import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowUpRight,
  Box,
  Check,
  ChevronDown,
  CircleDollarSign,
  Clock3,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Package,
  Plus,
  Search,
  Settings,
  ShoppingCart,
  Users,
  X,
} from "lucide-react";
import "./admin.css";

type Category = "Running" | "Training" | "Lifestyle";
type OrderStatus = "confirmed" | "processing" | "shipped" | "delivered" | "cancelled";
type Section = "Overview" | "Products" | "Orders" | "Customers" | "Subscribers" | "Settings";

interface Product {
  id: string;
  name: string;
  category: Category;
  price: number;
  rating: number;
  reviews: number;
  image: string;
  color: string;
  tag?: string;
  description: string;
  sizes: number[];
  stock: number;
}

interface Order {
  id: string;
  customerName: string;
  customerEmail: string;
  items: Array<{ name: string; quantity: number; size: number }>;
  total: number;
  createdAt: string;
  status: OrderStatus;
  paymentHint: string;
}

interface Customer {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  likes: number;
  orders: number;
  spent: number;
}

interface Overview {
  products: Product[];
  orders: Order[];
  customers: Customer[];
  subscribers: string[];
}

interface ProductForm {
  name: string;
  category: Category;
  price: string;
  stock: string;
  sizes: string;
  image: string;
  color: string;
  tag: string;
  description: string;
}

const sections: Array<{ name: Section; icon: typeof LayoutDashboard }> = [
  { name: "Overview", icon: LayoutDashboard },
  { name: "Products", icon: Package },
  { name: "Orders", icon: ShoppingCart },
  { name: "Customers", icon: Users },
  { name: "Subscribers", icon: Mail },
  { name: "Settings", icon: Settings },
];

const statusNames: Record<OrderStatus, string> = {
  confirmed: "Confirmed",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

const emptyProduct: ProductForm = {
  name: "",
  category: "Running",
  price: "",
  stock: "0",
  sizes: "38, 39, 40, 41, 42, 43",
  image: "",
  color: "",
  tag: "",
  description: "",
};

async function adminRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const response = await fetch(`/api/admin${path}`, {
    ...options,
    headers,
    credentials: "include",
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof payload.error === "string" ? payload.error : "The request could not be completed.",
    );
  }
  return payload as T;
}

function money(value: number) {
  return `${value.toLocaleString("vi-VN")}₫`;
}

function dateLabel(value: string) {
  return new Date(value).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toUpperCase();
}

export default function AdminDashboard() {
  const [authenticated, setAuthenticated] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [username, setUsername] = useState("admin");
  const [adminEmail, setAdminEmail] = useState("admin@example.com");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [overview, setOverview] = useState<Overview | null>(null);
  const [section, setSection] = useState<Section>(() => {
    const requested = new URLSearchParams(window.location.search).get("section")?.toLowerCase();
    const sections: Section[] = ["Overview", "Products", "Orders", "Customers", "Subscribers", "Settings"];
    return sections.find((item) => item.toLowerCase() === requested) ?? "Overview";
  });
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [productModal, setProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [productForm, setProductForm] = useState<ProductForm>(emptyProduct);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const refreshOverview = useCallback(async () => {
    const data = await adminRequest<Overview>("/overview");
    setOverview(data);
  }, []);

  useEffect(() => {
    adminRequest<{ user: { username: string; email: string } }>("/me")
      .then(({ user }) => {
        setUsername(user.username);
        setAdminEmail(user.email);
        setAuthenticated(true);
        return refreshOverview();
      })
      .catch(() => setAuthenticated(false))
      .finally(() => setCheckingSession(false));
  }, [refreshOverview]);

  const filteredProducts = useMemo(() => {
    const term = query.trim().toLowerCase();
    return (overview?.products ?? []).filter((product) =>
      `${product.name} ${product.category} ${product.color}`.toLowerCase().includes(term),
    );
  }, [overview?.products, query]);

  const filteredOrders = useMemo(() => {
    const term = query.trim().toLowerCase();
    return (overview?.orders ?? []).filter((order) =>
      `${order.id} ${order.customerName} ${order.customerEmail}`.toLowerCase().includes(term),
    );
  }, [overview?.orders, query]);

  const filteredCustomers = useMemo(() => {
    const term = query.trim().toLowerCase();
    return (overview?.customers ?? []).filter((customer) =>
      `${customer.name} ${customer.email}`.toLowerCase().includes(term),
    );
  }, [overview?.customers, query]);

  const sales = (overview?.orders ?? [])
    .filter((order) => order.status !== "cancelled")
    .reduce((sum, order) => sum + order.total, 0);
  const pendingOrders = (overview?.orders ?? []).filter(
    (order) => order.status === "confirmed" || order.status === "processing",
  ).length;
  const lowStock = (overview?.products ?? []).filter((product) => product.stock < 8).length;

  const signIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setLoginError("");
    try {
      const { user } = await adminRequest<{ user: { username: string; email: string } }>("/login", {
        method: "POST",
        body: JSON.stringify({ identifier: username, password }),
      });
      setUsername(user.username);
      setAdminEmail(user.email);
      setPassword("");
      setAuthenticated(true);
      await refreshOverview();
    } catch (reason) {
      setAuthenticated(false);
      setLoginError(reason instanceof Error ? reason.message : "Unable to sign in.");
    } finally {
      setBusy(false);
    }
  };

  const signOut = async () => {
    try {
      await adminRequest("/logout", { method: "POST" });
      setAuthenticated(false);
      setOverview(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to sign out.");
    }
  };

  const openNewProduct = () => {
    setEditingProduct(null);
    setProductForm(emptyProduct);
    setProductModal(true);
  };

  const openEditProduct = (product: Product) => {
    setEditingProduct(product);
    setProductForm({
      name: product.name,
      category: product.category,
      price: String(product.price),
      stock: String(product.stock),
      sizes: product.sizes.join(", "),
      image: product.image,
      color: product.color,
      tag: product.tag ?? "",
      description: product.description,
    });
    setProductModal(true);
  };

  const saveProduct = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body = {
        ...productForm,
        price: Number(productForm.price),
        stock: Number(productForm.stock),
        sizes: productForm.sizes.split(",").map((size) => Number(size.trim())),
        rating: editingProduct?.rating ?? 0,
        reviews: editingProduct?.reviews ?? 0,
      };
      await adminRequest(`/products${editingProduct ? `/${editingProduct.id}` : ""}`, {
        method: editingProduct ? "PUT" : "POST",
        body: JSON.stringify(body),
      });
      await refreshOverview();
      setProductModal(false);
      setNotice(editingProduct ? "Product updated." : "Product added.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to save product.");
    } finally {
      setBusy(false);
    }
  };

  const deleteProduct = async (product: Product) => {
    if (!window.confirm(`Delete ${product.name}?`)) return;
    setError("");
    try {
      await adminRequest(`/products/${product.id}`, { method: "DELETE" });
      await refreshOverview();
      setNotice("Product deleted.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to delete product.");
    }
  };

  const updateOrder = async (orderId: string, status: OrderStatus) => {
    setError("");
    try {
      await adminRequest(`/orders/${orderId}`, {
        method: "PUT",
        body: JSON.stringify({ status }),
      });
      await refreshOverview();
      setNotice("Order status updated.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to update order.");
    }
  };

  const updateCredentials = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { user } = await adminRequest<{ user: { username: string; email: string } }>("/credentials", {
        method: "PUT",
        body: JSON.stringify({ username, email: adminEmail, currentPassword, newPassword }),
      });
      setUsername(user.username);
      setAdminEmail(user.email);
      setCurrentPassword("");
      setNewPassword("");
      setNotice("Admin credentials updated.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to update credentials.");
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 3000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  if (checkingSession) {
    return <div className="admin-loading"><span className="admin-spinner" />Loading admin workspace</div>;
  }

  if (!authenticated) {
    return (
      <main className="admin-login">
        <div className="admin-login-card">
          <a className="admin-brand" href="/"><span className="brand-mark">S</span> stride<span>.</span></a>
          <p className="admin-eyebrow">Store management</p>
          <h1>Welcome back.</h1>
          <p className="admin-login-copy">Sign in to manage your store, orders, and customers.</p>
          <form onSubmit={signIn}>
            <label>Username or email<input type="text" autoComplete="username" placeholder="admin or admin@example.com" value={username} onChange={(event) => setUsername(event.target.value)} required /></label>
            <label>Password<input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
            {loginError && <p className="admin-form-error" role="alert">{loginError}</p>}
            <button className="admin-primary-button" type="submit" disabled={busy} aria-busy={busy}>{busy ? "Signing in..." : "Sign in"}<ArrowUpRight size={17} /></button>
          </form>
          <a className="admin-back-link" href="/">← Back to storefront</a>
        </div>
        <div className="admin-login-art"><div className="admin-art-ring" /><div className="admin-art-copy"><span>STRIDE / CONTROL</span><strong>Good things<br />are in motion.</strong></div><div className="admin-art-bottom">ADMINISTRATION · EST. 2026</div></div>
      </main>
    );
  }

  if (!overview) {
    return <div className="admin-loading"><span className="admin-spinner" />Loading store data</div>;
  }

  return (
    <div className="admin-app">
      <aside className={`admin-sidebar${mobileMenu ? " is-open" : ""}`}>
        <a className="admin-brand" href="/"><span className="brand-mark">S</span> stride<span>.</span></a>
        <p className="admin-nav-label">WORKSPACE</p>
        <nav>
          {sections.map(({ name, icon: Icon }) => (
            <button key={name} className={section === name ? "active" : ""} onClick={() => { setSection(name); setQuery(""); setMobileMenu(false); }}>
              <Icon size={18} strokeWidth={1.8} /><span>{name}</span>
              {name === "Orders" && pendingOrders > 0 && <b>{pendingOrders}</b>}
            </button>
          ))}
        </nav>
        <div className="admin-sidebar-bottom">
          <div className="admin-user-chip"><div className="admin-avatar">A</div><div><strong>{username}</strong><span>Administrator</span></div><button aria-label="Sign out" onClick={signOut}><LogOut size={17} /></button></div>
        </div>
      </aside>
      {mobileMenu && <button className="admin-mobile-shade" aria-label="Close navigation" onClick={() => setMobileMenu(false)} />}
      <main className="admin-main">
        <header className="admin-topbar">
          <button className="admin-mobile-menu" aria-label="Open navigation" onClick={() => setMobileMenu(true)}><Menu size={21} /></button>
          <div className="admin-breadcrumb"><span>Stride</span><span>/</span><strong>{section}</strong></div>
          <div className="admin-top-actions"><span className="admin-live-dot" />Store is live<a href="/" target="_blank" rel="noreferrer">View storefront <ArrowUpRight size={14} /></a></div>
        </header>
        <div className="admin-content">
          <div className="admin-page-heading">
            <div><p className="admin-eyebrow">Tuesday, {new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</p><h1>{section === "Overview" ? "Good morning, admin." : section}</h1><p>{section === "Overview" ? "Here’s what’s happening with your store today." : `Manage your store ${section.toLowerCase()} and keep everything running smoothly.`}</p></div>
            {section === "Products" && <button className="admin-primary-button add-product-button" onClick={openNewProduct}><Plus size={17} /> Add product</button>}
          </div>
          {error && <div className="admin-alert error" role="alert"><X size={16} />{error}<button onClick={() => setError("")} aria-label="Dismiss error"><X size={15} /></button></div>}
          {notice && <div className="admin-alert success" role="status"><Check size={16} />{notice}<button onClick={() => setNotice("")} aria-label="Dismiss notification"><X size={15} /></button></div>}

          {section === "Overview" && <OverviewPanel overview={overview} sales={sales} pendingOrders={pendingOrders} lowStock={lowStock} setSection={setSection} />}
          {section === "Products" && <ProductPanel products={filteredProducts} query={query} setQuery={setQuery} onEdit={openEditProduct} onDelete={deleteProduct} />}
          {section === "Orders" && <OrderPanel orders={filteredOrders} query={query} setQuery={setQuery} onUpdate={updateOrder} />}
          {section === "Customers" && <CustomerPanel customers={filteredCustomers} query={query} setQuery={setQuery} />}
          {section === "Subscribers" && <SubscriberPanel emails={overview.subscribers} query={query} setQuery={setQuery} />}
          {section === "Settings" && <SettingsPanel username={username} setUsername={setUsername} email={adminEmail} setEmail={setAdminEmail} currentPassword={currentPassword} setCurrentPassword={setCurrentPassword} newPassword={newPassword} setNewPassword={setNewPassword} busy={busy} onSave={updateCredentials} />}
          <footer className="admin-footer"><span>Stride admin workspace</span><span>© 2026 Stride Athletics</span></footer>
        </div>
      </main>
      {productModal && <div className="admin-modal-shade" onMouseDown={(event) => { if (event.target === event.currentTarget) setProductModal(false); }}>
        <section className="admin-product-modal" aria-labelledby="product-modal-title">
          <header><div><p className="admin-eyebrow">Catalog</p><h2 id="product-modal-title">{editingProduct ? "Edit product" : "Add a product"}</h2></div><button className="admin-icon-button" onClick={() => setProductModal(false)} aria-label="Close"><X size={19} /></button></header>
          <form onSubmit={saveProduct}>
            <div className="admin-form-grid">
              <label className="wide">Product name<input value={productForm.name} onChange={(event) => setProductForm({ ...productForm, name: event.target.value })} required minLength={2} /></label>
              <label>Category<select value={productForm.category} onChange={(event) => setProductForm({ ...productForm, category: event.target.value as Category })}><option>Running</option><option>Training</option><option>Lifestyle</option></select></label>
              <label>Price (VND)<input type="number" min="1" step="1000" value={productForm.price} onChange={(event) => setProductForm({ ...productForm, price: event.target.value })} required /></label>
              <label>Stock quantity<input type="number" min="0" step="1" value={productForm.stock} onChange={(event) => setProductForm({ ...productForm, stock: event.target.value })} required /></label>
              <label>Available sizes<input value={productForm.sizes} onChange={(event) => setProductForm({ ...productForm, sizes: event.target.value })} placeholder="38, 39, 40" required /></label>
              <label>Color<input value={productForm.color} onChange={(event) => setProductForm({ ...productForm, color: event.target.value })} required /></label>
              <label>Product tag<input value={productForm.tag} onChange={(event) => setProductForm({ ...productForm, tag: event.target.value })} placeholder="Optional" /></label>
              <label className="wide">Image URL<input type="url" value={productForm.image} onChange={(event) => setProductForm({ ...productForm, image: event.target.value })} required /></label>
              <label className="wide">Description<textarea value={productForm.description} onChange={(event) => setProductForm({ ...productForm, description: event.target.value })} rows={3} required /></label>
            </div>
            <footer><button type="button" className="admin-secondary-button" onClick={() => setProductModal(false)}>Cancel</button><button className="admin-primary-button" disabled={busy}>{busy ? "Saving..." : editingProduct ? "Save changes" : "Add product"}</button></footer>
          </form>
        </section>
      </div>}
    </div>
  );
}

function OverviewPanel({ overview, sales, pendingOrders, lowStock, setSection }: {
  overview: Overview;
  sales: number;
  pendingOrders: number;
  lowStock: number;
  setSection: (section: Section) => void;
}) {
  const chartData = Array.from({ length: 6 }, (_, index) => {
    const date = new Date();
    date.setMonth(date.getMonth() - 5 + index, 1);
    const month = date.getMonth();
    const value = overview.orders
      .filter((order) => order.status !== "cancelled" && new Date(order.createdAt).getMonth() === month && new Date(order.createdAt).getFullYear() === date.getFullYear())
      .reduce((sum, order) => sum + order.total, 0);
    return { label: date.toLocaleDateString("en-US", { month: "short" }), value };
  });
  const highest = Math.max(1, ...chartData.map((item) => item.value));
  const recentOrders = overview.orders.slice(0, 5);
  return <>
    <section className="admin-stat-grid">
      <StatCard label="Total sales" value={money(sales)} note="All-time, excluding cancelled" icon={CircleDollarSign} badge="All time" />
      <StatCard label="Orders" value={String(overview.orders.length)} note={`${pendingOrders} need attention`} icon={ShoppingCart} badge="Storewide" />
      <StatCard label="Products" value={String(overview.products.length)} note={`${lowStock} items low in stock`} icon={Box} badge={lowStock ? "Restock soon" : "Healthy"} />
      <StatCard label="Customers" value={String(overview.customers.length)} note={`${overview.subscribers.length} newsletter subscribers`} icon={Users} badge="Accounts" />
    </section>
    <section className="admin-overview-grid">
      <article className="admin-card sales-card">
        <header className="admin-card-heading"><div><p className="admin-eyebrow">Performance</p><h2>Sales overview</h2></div><button className="admin-period-button">Last 6 months <ChevronDown size={15} /></button></header>
        <div className="sales-chart">
          <div className="chart-y-labels"><span>{money(highest)}</span><span>{money(highest * .66)}</span><span>{money(highest * .33)}</span><span>0₫</span></div>
          <div className="chart-plot">
            {[0, 1, 2, 3].map((line) => <div key={line} className="chart-grid-line" style={{ bottom: `${line * 33.333}%` }} />)}
            <div className="chart-bars">{chartData.map((item, index) => <div className="chart-bar-group" key={`${item.label}-${index}`}><div className="chart-bar-track"><span className={index === chartData.length - 1 ? "chart-bar current" : "chart-bar"} style={{ height: `${Math.max(4, item.value / highest * 100)}%` }} title={money(item.value)} /></div><small>{item.label}</small></div>)}</div>
          </div>
        </div>
      </article>
      <article className="admin-card attention-card">
        <header className="admin-card-heading"><div><p className="admin-eyebrow">Action needed</p><h2>Store health</h2></div><Settings size={19} /></header>
        <button className="health-row" onClick={() => setSection("Orders")}><span className="health-icon amber"><Clock3 size={17} /></span><span><strong>{pendingOrders} orders</strong><small>Waiting for fulfilment</small></span><ArrowUpRight size={16} /></button>
        <button className="health-row" onClick={() => setSection("Products")}><span className="health-icon coral"><Package size={17} /></span><span><strong>{lowStock} low-stock items</strong><small>Less than 8 units remaining</small></span><ArrowUpRight size={16} /></button>
        <button className="health-row" onClick={() => setSection("Subscribers")}><span className="health-icon green"><Mail size={17} /></span><span><strong>{overview.subscribers.length} subscribers</strong><small>Growing your audience</small></span><ArrowUpRight size={16} /></button>
      </article>
    </section>
    <section className="admin-card recent-orders-card">
      <header className="admin-card-heading"><div><p className="admin-eyebrow">The latest</p><h2>Recent orders</h2></div><button className="admin-text-button" onClick={() => setSection("Orders")}>View all <ArrowUpRight size={15} /></button></header>
      <OrderTable orders={recentOrders} onUpdate={() => {}} compact />
    </section>
  </>;
}

function StatCard({ label, value, note, icon: Icon, badge }: {
  label: string;
  value: string;
  note: string;
  icon: typeof Box;
  badge: string;
}) {
  return <article className="admin-stat-card"><div className="stat-top"><span>{label}</span><Icon size={19} /></div><strong className="stat-value">{value}</strong><div className="stat-bottom"><span>{note}</span><b>{badge}</b></div></article>;
}

function TableToolbar({ count, query, setQuery, placeholder }: {
  count: number;
  query: string;
  setQuery: (value: string) => void;
  placeholder: string;
}) {
  return <div className="admin-table-toolbar"><span>{count} {count === 1 ? "result" : "results"}</span><label><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={placeholder} />{query && <button onClick={() => setQuery("")} aria-label="Clear search"><X size={14} /></button>}</label></div>;
}

function ProductPanel({ products, query, setQuery, onEdit, onDelete }: {
  products: Product[];
  query: string;
  setQuery: (value: string) => void;
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
}) {
  return <section className="admin-card admin-table-card"><TableToolbar count={products.length} query={query} setQuery={setQuery} placeholder="Search products..." />
    <div className="admin-table-scroll"><table><thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Inventory</th><th>Status</th><th /></tr></thead><tbody>
      {products.map((product) => <tr key={product.id}><td><div className="product-cell"><img src={product.image} alt="" /><span><strong>{product.name}</strong><small>{product.color}</small></span></div></td><td>{product.category}</td><td className="table-price">{money(product.price)}</td><td>{product.stock} units</td><td><span className={`inventory-pill ${product.stock < 8 ? "low" : "in-stock"}`}><i />{product.stock < 8 ? "Low stock" : "In stock"}</span></td><td><div className="table-actions"><button onClick={() => onEdit(product)}>Edit</button><button className="delete-action" onClick={() => onDelete(product)} aria-label={`Delete ${product.name}`}><X size={16} /></button></div></td></tr>)}
      {!products.length && <EmptyRow colSpan={6} text="No products match your search." />}
    </tbody></table></div>
  </section>;
}

function OrderPanel({ orders, query, setQuery, onUpdate }: {
  orders: Order[];
  query: string;
  setQuery: (value: string) => void;
  onUpdate: (id: string, status: OrderStatus) => void;
}) {
  return <section className="admin-card admin-table-card"><TableToolbar count={orders.length} query={query} setQuery={setQuery} placeholder="Search orders or customers..." /><OrderTable orders={orders} onUpdate={onUpdate} /></section>;
}

function OrderTable({ orders, onUpdate, compact = false }: {
  orders: Order[];
  onUpdate: (id: string, status: OrderStatus) => void;
  compact?: boolean;
}) {
  return <div className="admin-table-scroll"><table><thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Total</th><th>Status</th>{!compact && <th>Payment</th>}</tr></thead><tbody>
    {orders.map((order) => <tr key={order.id}><td><strong className="order-id">#{order.id.slice(-8).toUpperCase()}</strong><small className="table-subline">{order.items.reduce((sum, item) => sum + item.quantity, 0)} items</small></td><td><strong>{order.customerName}</strong><small className="table-subline">{order.customerEmail}</small></td><td>{dateLabel(order.createdAt)}</td><td className="table-price">{money(order.total)}</td><td>{compact ? <span className={`status-pill ${order.status}`}>{statusNames[order.status]}</span> : <label className="status-select"><select aria-label={`Status for order ${order.id}`} value={order.status} onChange={(event) => onUpdate(order.id, event.target.value as OrderStatus)}>{Object.entries(statusNames).map(([value, name]) => <option value={value} key={value}>{name}</option>)}</select><ChevronDown size={13} /></label>}</td>{!compact && <td>{order.paymentHint}</td>}</tr>)}
    {!orders.length && <EmptyRow colSpan={compact ? 5 : 6} text="No orders yet." />}
  </tbody></table></div>;
}

function CustomerPanel({ customers, query, setQuery }: {
  customers: Customer[];
  query: string;
  setQuery: (value: string) => void;
}) {
  return <section className="admin-card admin-table-card"><TableToolbar count={customers.length} query={query} setQuery={setQuery} placeholder="Search customers..." />
    <div className="admin-table-scroll"><table><thead><tr><th>Customer</th><th>Joined</th><th>Orders</th><th>Wishlist</th><th>Total spent</th></tr></thead><tbody>
      {customers.map((customer) => <tr key={customer.id}><td><div className="customer-cell"><div className="customer-avatar">{initials(customer.name)}</div><span><strong>{customer.name}</strong><small>{customer.email}</small></span></div></td><td>{dateLabel(customer.createdAt)}</td><td>{customer.orders}</td><td>{customer.likes} saved</td><td className="table-price">{money(customer.spent)}</td></tr>)}
      {!customers.length && <EmptyRow colSpan={5} text="No customers match your search." />}
    </tbody></table></div>
  </section>;
}

function SubscriberPanel({ emails, query, setQuery }: {
  emails: string[];
  query: string;
  setQuery: (value: string) => void;
}) {
  const filtered = emails.filter((email) => email.toLowerCase().includes(query.trim().toLowerCase()));
  return <section className="admin-card admin-table-card"><TableToolbar count={filtered.length} query={query} setQuery={setQuery} placeholder="Search subscribers..." />
    <div className="admin-table-scroll"><table><thead><tr><th>Email address</th><th>Audience</th><th>Subscription</th></tr></thead><tbody>
      {filtered.map((email) => <tr key={email}><td><div className="subscriber-cell"><span className="subscriber-icon"><Mail size={17} /></span><strong>{email}</strong></div></td><td>Newsletter</td><td><span className="inventory-pill in-stock"><i />Subscribed</span></td></tr>)}
      {!filtered.length && <EmptyRow colSpan={3} text="No subscribers match your search." />}
    </tbody></table></div>
  </section>;
}

function EmptyRow({ colSpan, text }: { colSpan: number; text: string }) {
  return <tr><td className="admin-empty-row" colSpan={colSpan}>{text}</td></tr>;
}

function SettingsPanel({ username, setUsername, email, setEmail, currentPassword, setCurrentPassword, newPassword, setNewPassword, busy, onSave }: {
  username: string;
  setUsername: (value: string) => void;
  email: string;
  setEmail: (value: string) => void;
  currentPassword: string;
  setCurrentPassword: (value: string) => void;
  newPassword: string;
  setNewPassword: (value: string) => void;
  busy: boolean;
  onSave: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return <section className="admin-card admin-settings-card">
    <div><p className="admin-eyebrow">Admin account</p><h2>Sign-in details</h2><p>Change your account name, email, or password. Your current session will stay active.</p></div>
    <form onSubmit={onSave}>
      <label>Account name<input autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} minLength={3} maxLength={32} required /></label>
      <label>Admin email<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
      <label>Current password<input type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required /></label>
      <label>New password<input type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} minLength={8} required /></label>
      <button className="admin-primary-button" disabled={busy}>{busy ? "Saving..." : "Update credentials"}</button>
    </form>
  </section>;
}
