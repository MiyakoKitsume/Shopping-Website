import { randomBytes } from "crypto";
import { Router } from "express";
import {
  clearAdminSessionCookie,
  createAdminSession,
  destroyAdminSession,
  getAdminSession,
  getAdminSessionToken,
  setAdminSessionCookie,
  verifyAdminCredentials,
} from "./admin-auth.ts";
import { hashPassword } from "./auth.ts";
import { loadStore, saveStore, type OrderRecord } from "./store.ts";
import type { Product } from "./catalog.ts";

export const adminApi = Router();

adminApi.post("/login", async (req, res) => {
  try {
    const identifier = String(req.body?.identifier ?? req.body?.username ?? "");
    const password = String(req.body?.password ?? "");
    if (!(await verifyAdminCredentials(identifier, password))) {
      res.status(401).json({ error: "Invalid account name or password" });
      return;
    }
    const account = loadStore().adminAccount!;
    setAdminSessionCookie(res, createAdminSession());
    res.json({ user: { username: account.username, email: account.email ?? "" } });
  } catch (error) {
    console.error("Admin login failed", error);
    res.status(500).json({ error: "Unable to sign in." });
  }
});

adminApi.post("/logout", (req, res) => {
  destroyAdminSession(req);
  clearAdminSessionCookie(res);
  res.json({ ok: true });
});

adminApi.use((req, res, next) => {
  const token = getAdminSessionToken(req);
  if (!token || !getAdminSession(req)) {
    res.status(401).json({ error: "Admin sign-in required" });
    return;
  }
  setAdminSessionCookie(res, token);
  next();
});

adminApi.get("/me", (_req, res) => {
  const account = loadStore().adminAccount;
  res.json({ user: { username: account?.username ?? "admin", email: account?.email ?? "" } });
});

adminApi.put("/credentials", async (req, res) => {
  try {
    const store = loadStore();
    const account = store.adminAccount;
    const currentPassword = String(req.body?.currentPassword ?? "");
    const newPassword = String(req.body?.newPassword ?? "");
    const username = String(req.body?.username ?? "").trim();
    const email = String(req.body?.email ?? "").trim().toLowerCase();
    if (!account || !(await verifyAdminCredentials(account.username, currentPassword))) {
      res.status(401).json({ error: "Current password is incorrect." });
      return;
    }
    if (!/^[a-zA-Z0-9._-]{3,32}$/.test(username)) {
      res.status(400).json({ error: "Account name must be 3–32 letters, numbers, dots, dashes, or underscores." });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: "Enter a valid admin email address." });
      return;
    }
    if (newPassword.length < 8) {
      res.status(400).json({ error: "New password must be at least 8 characters." });
      return;
    }
    account.username = username;
    account.email = email;
    account.passwordHash = await hashPassword(newPassword);
    await saveStore(store);
    res.json({ user: { username, email } });
  } catch (error) {
    console.error("Admin credentials update failed", error);
    res.status(500).json({ error: "Unable to update admin credentials." });
  }
});

adminApi.get("/overview", (_req, res) => {
  const store = loadStore();
  const customers = store.users.map(({ id, name, email, createdAt, likes }) => ({
    id,
    name,
    email,
    createdAt,
    likes: likes.length,
    orders: store.orders.filter((order) => order.userId === id).length,
    spent: store.orders
      .filter((order) => order.userId === id && order.status !== "cancelled")
      .reduce((sum, order) => sum + order.total, 0),
  }));
  const orders = store.orders
    .map((order) => {
      const customer = store.users.find((user) => user.id === order.userId);
      return {
        ...order,
        customerName: customer?.name ?? `${order.contact.firstName} ${order.contact.lastName}`.trim(),
        customerEmail: customer?.email ?? order.contact.email,
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json({
    products: store.products,
    orders,
    customers,
    subscribers: store.subscribers,
  });
});

adminApi.post("/products", (req, res) => {
  const product = parseProduct(req.body);
  if (!product) {
    res.status(400).json({ error: "Enter a valid product name, category, price, stock, sizes, and image." });
    return;
  }
  const store = loadStore();
  const id = `product_${randomBytes(6).toString("hex")}`;
  const created: Product = { ...product, id };
  store.products.push(created);
  saveStore(store);
  res.status(201).json({ product: created });
});

adminApi.put("/products/:id", (req, res) => {
  const product = parseProduct(req.body);
  if (!product) {
    res.status(400).json({ error: "Enter a valid product name, category, price, stock, sizes, and image." });
    return;
  }
  const store = loadStore();
  const index = store.products.findIndex((item) => item.id === req.params.id);
  if (index < 0) {
    res.status(404).json({ error: "Product not found" });
    return;
  }
  const updated: Product = { ...product, id: req.params.id };
  store.products[index] = updated;
  saveStore(store);
  res.json({ product: updated });
});

adminApi.delete("/products/:id", (req, res) => {
  const store = loadStore();
  const index = store.products.findIndex((item) => item.id === req.params.id);
  if (index < 0) {
    res.status(404).json({ error: "Product not found" });
    return;
  }
  store.products.splice(index, 1);
  if (!store.deletedProductIds.includes(req.params.id)) {
    store.deletedProductIds.push(req.params.id);
  }
  saveStore(store);
  res.json({ ok: true });
});

adminApi.put("/orders/:id", (req, res) => {
  const statuses: OrderRecord["status"][] = [
    "confirmed",
    "processing",
    "shipped",
    "delivered",
    "cancelled",
  ];
  const nextStatus = req.body?.status;
  if (!statuses.includes(nextStatus)) {
    res.status(400).json({ error: "Invalid order status" });
    return;
  }
  const store = loadStore();
  const order = store.orders.find((item) => item.id === req.params.id);
  if (!order) {
    res.status(404).json({ error: "Order not found" });
    return;
  }
  if (order.status !== "cancelled" && nextStatus === "cancelled") {
    for (const item of order.items) {
      const product = store.products.find((candidate) => candidate.id === item.productId);
      if (product) product.stock += item.quantity;
    }
  } else if (order.status === "cancelled" && nextStatus !== "cancelled") {
    for (const item of order.items) {
      const product = store.products.find((candidate) => candidate.id === item.productId);
      if (!product || product.stock < item.quantity) {
        res.status(409).json({ error: `Not enough stock to reopen this order (${item.name}).` });
        return;
      }
    }
    for (const item of order.items) {
      const product = store.products.find((candidate) => candidate.id === item.productId);
      if (product) product.stock -= item.quantity;
    }
  }
  order.status = nextStatus;
  saveStore(store);
  res.json({ order });
});

function parseProduct(value: unknown): Omit<Product, "id"> | null {
  if (!value || typeof value !== "object") return null;
  const input = value as Record<string, unknown>;
  const category = input.category;
  const price = Number(input.price);
  const stock = Number(input.stock);
  const rating = Number(input.rating ?? 0);
  const reviews = Number(input.reviews ?? 0);
  const sizes = Array.isArray(input.sizes) ? input.sizes.map(Number) : [];
  const name = String(input.name ?? "").trim();
  const image = String(input.image ?? "").trim();
  if (
    name.length < 2 ||
    !["Running", "Training", "Lifestyle"].includes(String(category)) ||
    !Number.isInteger(price) ||
    price <= 0 ||
    !Number.isInteger(stock) ||
    stock < 0 ||
    !sizes.length ||
    sizes.some((size) => !Number.isInteger(size) || size < 1 || size > 60) ||
    !Number.isFinite(rating) ||
    rating < 0 ||
    rating > 5 ||
    !Number.isInteger(reviews) ||
    reviews < 0 ||
    !image ||
    !String(input.color ?? "").trim() ||
    !String(input.description ?? "").trim()
  ) {
    return null;
  }
  return {
    name,
    category: category as Product["category"],
    price,
    stock,
    sizes: [...new Set(sizes)],
    image,
    color: String(input.color).trim(),
    description: String(input.description).trim(),
    rating,
    reviews,
    ...(String(input.tag ?? "").trim() ? { tag: String(input.tag).trim() } : {}),
  };
}
