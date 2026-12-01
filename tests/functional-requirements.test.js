import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { Builder, By, until } from "selenium-webdriver";
import chrome from "selenium-webdriver/chrome.js";
import { existsSync } from "node:fs";
import path from "node:path";

const baseUrl = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const browser = process.env.SELENIUM_BROWSER ?? "chrome";
const isBrave = browser.toLowerCase() === "brave";
let driver;

before(async () => {
  const options = new chrome.Options().addArguments(
    "--headless=new",
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--window-size=1440,1000",
  );
  if (isBrave) {
    const braveBinary = process.env.BRAVE_BINARY ?? [
      process.env.LOCALAPPDATA &&
        path.join(process.env.LOCALAPPDATA, "BraveSoftware", "Brave-Browser", "Application", "brave.exe"),
      process.env.PROGRAMFILES &&
        path.join(process.env.PROGRAMFILES, "BraveSoftware", "Brave-Browser", "Application", "brave.exe"),
      process.env["PROGRAMFILES(X86)"] &&
        path.join(process.env["PROGRAMFILES(X86)"], "BraveSoftware", "Brave-Browser", "Application", "brave.exe"),
    ].find((candidate) => candidate && existsSync(candidate));
    if (!braveBinary) {
      throw new Error("Brave was not found. Set BRAVE_BINARY to the path of brave.exe.");
    }
    options.setChromeBinaryPath(braveBinary);
  }
  driver = await new Builder()
    .forBrowser(isBrave ? "chrome" : browser)
    .setChromeOptions(options)
    .build();
});

after(async () => {
  if (driver) await driver.quit();
});

async function clickScrolled(locator) {
  const element = await driver.findElement(locator);
  await driver.executeScript(
    "arguments[0].scrollIntoView({ block: 'center', behavior: 'instant' })",
    element,
  );
  await element.click();
}

test("Shopper can find products, manage a cart, and complete checkout", async () => {
  await driver.get(baseUrl);
  await driver.manage().window().setRect({ width: 1440, height: 1000 });
  await driver.executeScript("window.localStorage.clear()");
  await driver.navigate().refresh();
  await driver.wait(until.elementsLocated(By.css(".product-card")), 10_000);

  assert.equal(await driver.findElements(By.css(".product-card")).then((cards) => cards.length), 6);

  await clickScrolled(By.xpath("//button[normalize-space()='Chạy bộ']"));
  assert.equal(await driver.findElements(By.css(".product-card")).then((cards) => cards.length), 3);

  const search = await driver.findElement(By.id("search"));
  await search.sendKeys("Cloudsurfer");
  assert.equal(await driver.findElements(By.css(".product-card")).then((cards) => cards.length), 1);
  assert.match(await driver.findElement(By.css(".product-card")).getText(), /Cloudsurfer Max/);
  await search.sendKeys(" not found");
  assert.match(await driver.findElement(By.css(".empty-state")).getText(), /Không tìm thấy sản phẩm/);
  await driver.findElement(By.css("[aria-label='Xóa tìm kiếm']")).click();

  await clickScrolled(By.xpath("//button[normalize-space()='Tất cả']"));
  await clickScrolled(By.css(".sort-button"));
  await clickScrolled(By.xpath("//button[normalize-space()='Giá tăng dần']"));
  assert.match(await driver.findElement(By.css(".product-card")).getText(), /Everyday Knit/);
  await clickScrolled(By.css(".sort-button"));
  await clickScrolled(By.xpath("//button[normalize-space()='Nổi bật']"));
  await clickScrolled(
    By.xpath("//button[@class='name-button' and normalize-space()='Aero Glide 3']"),
  );
  await driver.findElement(By.xpath("//div[contains(@class,'size-grid')]/button[normalize-space()='41']")).click();
  await driver.findElement(By.css(".detail-add")).click();

  await clickScrolled(By.css(".bag-button"));
  await driver.wait(until.elementLocated(By.css(".bag-item")), 5_000);
  assert.match(await driver.findElement(By.css(".bag-item")).getText(), /Size 41/);
  await driver.findElement(By.css(".bag-item .quantity-control button:last-child")).click();
  assert.equal(await driver.findElement(By.css(".quantity-control span")).getText(), "2");
  await driver.findElement(By.css("[aria-label='Đóng giỏ hàng']")).click();

  await driver.navigate().refresh();
  await clickScrolled(By.css(".bag-button"));
  await driver.wait(until.elementLocated(By.css(".bag-item")), 5_000);
  assert.equal(await driver.findElement(By.css(".quantity-control span")).getText(), "2");
  await driver.findElement(By.css(".checkout-button")).click();

  await driver.wait(until.elementLocated(By.css("#login-title")), 5_000);
  await driver.findElement(By.name("login-identifier")).sendKeys("demo@stride.vn");
  await driver.findElement(By.css(".login-form input[type='password']")).sendKeys("stride123");
  await driver.findElement(By.css(".login-submit")).click();

  await driver.wait(async () =>
    (await driver.findElements(By.css(".checkout-form"))).length > 0 ||
    (await driver.findElements(By.css(".customer-auth-error"))).length > 0,
  5_000);
  const checkoutLoginErrors = await driver.findElements(By.css(".customer-auth-error"));
  assert.equal(checkoutLoginErrors.length, 0, checkoutLoginErrors.length
    ? await checkoutLoginErrors[0].getText()
    : "Customer sign-in failed");
  await driver.wait(until.elementLocated(By.css(".checkout-form")), 5_000);
  await driver.findElement(By.name("email")).sendKeys("demo@stride.vn");
  await driver.findElement(By.name("firstName")).sendKeys("An");
  await driver.findElement(By.name("lastName")).sendKeys("Nguyen");
  await driver.findElement(By.name("address")).sendKeys("12 Nguyen Hue");
  await driver.findElement(By.name("city")).sendKeys("Ho Chi Minh City");
  await driver.findElement(By.name("postalCode")).sendKeys("700000");
  await clickScrolled(
    By.xpath("//label[contains(., 'Thanh toán khi nhận hàng')]"),
  );
  await clickScrolled(By.xpath("//button[@type='submit' and normalize-space()='Đặt hàng']"));

  await driver.wait(until.elementLocated(By.css(".checkout-success-page")), 5_000);
  assert.match(await driver.findElement(By.css(".checkout-success-page")).getText(), /Đặt hàng thành công/i);

  await driver.findElement(By.css(".checkout-success-page button")).click();
  await driver.wait(until.elementsLocated(By.css(".product-card")), 5_000);
  const newsletterEmail = await driver.findElement(By.name("newsletter"));
  await newsletterEmail.sendKeys("selenium-functional-test@example.com");
  await clickScrolled(By.css(".newsletter button[type='submit']"));
  await driver.wait(
    until.elementLocated(By.xpath("//*[contains(., 'Đã đăng ký nhận tin thành công')]")),
    5_000,
  );
});

test("Admin is taken to Settings, stays signed in, and can sign out", async () => {
  await driver.manage().deleteAllCookies();
  await driver.get(baseUrl);
  await driver.executeScript("window.localStorage.clear()");
  await driver.navigate().refresh();
  await driver.wait(until.elementLocated(By.css(".account-button")), 10_000);
  await driver.findElement(By.css(".account-button")).click();
  await driver.wait(until.elementLocated(By.css(".login-mode-switch")), 5_000);
  await driver.findElement(By.xpath("//button[normalize-space()='Quản trị viên']")).click();
  await driver.findElement(By.name("login-identifier")).sendKeys("admin@example.com");
  await driver.findElement(By.name("login-password")).sendKeys("12345678");
  await clickScrolled(By.css(".login-submit[type='submit']"));

  await driver.wait(until.urlContains("/admin?section=settings"), 5_000);
  await driver.wait(until.elementLocated(By.css(".admin-settings-card")), 5_000);
  assert.match(await driver.findElement(By.css(".admin-settings-card h2")).getText(), /Sign-in details/i);
  await driver.navigate().refresh();
  await driver.wait(until.elementLocated(By.css(".admin-settings-card")), 5_000);
  await driver.get(baseUrl);
  await driver.wait(until.elementLocated(By.css(".admin-entry-button")), 5_000);
  await driver.findElement(By.css(".admin-entry-button")).click();
  await driver.wait(until.elementLocated(By.css(".admin-app")), 5_000);
  assert.match(await driver.findElement(By.css(".admin-page-heading h1")).getText(), /Good morning, admin/i);

  await clickScrolled(By.css(".admin-sidebar button[aria-label='Sign out']"));
  await driver.wait(until.elementLocated(By.css(".admin-login")), 5_000);
});

test("Customer can register and sign in with a username", async () => {
  const suffix = Date.now().toString(36);
  const username = `runner${suffix}`;
  const password = "runner123";

  await driver.manage().deleteAllCookies();
  await driver.get(baseUrl);
  await driver.executeScript("window.localStorage.clear()");
  await driver.navigate().refresh();
  await driver.findElement(By.css(".account-button")).click();
  await driver.findElement(By.xpath("//button[normalize-space()='Tạo tài khoản']")).click();
  await driver.findElement(By.name("register-name")).sendKeys("Selenium Runner");
  await driver.findElement(By.name("register-username")).sendKeys(username);
  await driver.findElement(By.name("register-email")).sendKeys(`${username}@example.com`);
  await driver.findElement(By.name("register-password")).sendKeys(password);
  await driver.findElement(By.name("register-confirmation")).sendKeys(password);
  await driver.findElement(By.css(".login-form .remember input[type='checkbox']")).click();
  await driver.findElement(By.css(".login-form button[type='submit']")).click();
  await driver.wait(async () => {
    const cards = await driver.findElements(By.css(".product-card"));
    const errors = await driver.findElements(By.css(".customer-auth-error"));
    return cards.length > 0 || errors.length > 0;
  }, 5_000);
  const registrationErrors = await driver.findElements(By.css(".customer-auth-error"));
  assert.equal(registrationErrors.length, 0, registrationErrors.length
    ? await registrationErrors[0].getText()
    : "Registration failed");
  await driver.wait(until.elementsLocated(By.css(".product-card")), 5_000);

  await driver.executeAsyncScript(
    "const done = arguments[arguments.length - 1]; fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }).then(() => done()).catch(done);",
  );
  await driver.navigate().refresh();
  await driver.findElement(By.css(".account-button")).click();
  await driver.findElement(By.name("login-identifier")).sendKeys(username);
  await driver.findElement(By.name("login-password")).sendKeys(password);
  await driver.findElement(By.css(".login-form button[type='submit']")).click();
  await driver.wait(async () =>
    (await driver.findElements(By.css(".product-card"))).length > 0 ||
    (await driver.findElements(By.css(".customer-auth-error"))).length > 0,
  5_000);
  const loginErrors = await driver.findElements(By.css(".customer-auth-error"));
  assert.equal(loginErrors.length, 0, loginErrors.length
    ? await loginErrors[0].getText()
    : "Username sign-in failed");
  await driver.wait(until.elementsLocated(By.css(".product-card")), 5_000);
});
