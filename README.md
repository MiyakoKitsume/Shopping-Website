# Stride

Cửa hàng giày thể thao full-stack: React, TypeScript, Vite ở frontend và Express ở backend. Giao diện tiếng Việt, font Arial.

## Tính năng

- Trang chủ và bộ sưu tập giày lấy từ API.
- Lọc theo danh mục, tìm kiếm, sắp xếp.
- Chi tiết sản phẩm, chọn size, tồn kho.
- Giỏ hàng (khách lưu local, thành viên lưu server).
- Đăng ký / đăng nhập phiên cookie HttpOnly.
- Khách hàng có thể đăng nhập bằng email hoặc tên đăng nhập; tên đăng nhập mới dài 3–24 ký tự.
- Yêu thích, newsletter, đơn hàng.
- Thanh toán COD hoặc thẻ mô phỏng (không lưu số thẻ).

Tài khoản demo: `demo@stride.vn` / `stride123`

Trang quản trị: mở [http://localhost:3000/admin](http://localhost:3000/admin) và đăng nhập bằng `admin` hoặc `admin@example.com` cùng mật khẩu `12345678`. Đăng nhập từ trang chính sẽ mở thẳng mục Settings. Phiên quản trị được giữ đến khi đăng xuất. Mật khẩu được lưu dưới dạng hash; hãy đổi thông tin đăng nhập trong mục Settings trước khi triển khai công khai.

## Công nghệ

React 19, TypeScript, Vite, Tailwind CSS, Lucide React, Express, tsx.

## Chạy máy

```bash
npm install
npm run dev
```

Mở [http://localhost:3000](http://localhost:3000).

| Lệnh | Mô tả |
| --- | --- |
| `npm run dev` | Máy chủ phát triển |
| `npm run build` | Build frontend và server |
| `npm run start` | Chạy bản production trong `dist` |
| `npm run lint` | Kiểm tra TypeScript |

Dữ liệu tài khoản, giỏ hàng và đơn được lưu tại `backend/data/store.json`.

## Kiểm thử Selenium

Cài Google Chrome (mặc định) hoặc Brave và chạy máy chủ trong một terminal:

```bash
npm run dev
```

Sau đó chạy bộ kiểm thử chức năng trong terminal khác:

```bash
npm run test:selenium
```

Selenium Manager tự tìm hoặc tải trình điều khiển trình duyệt khi cần. Để dùng Brave, đặt `SELENIUM_BROWSER=Brave`; nếu Brave được cài ở vị trí tùy chỉnh, đặt `BRAVE_BINARY` tới `brave.exe`. Có thể đặt `BASE_URL` để kiểm thử một máy chủ khác (mặc định `http://127.0.0.1:3000`).

## Kiểm thử hiệu năng (JMeter)

Khởi động máy chủ bằng `npm run dev`, sau đó chạy JMeter 5.6.3 trở lên từ thư mục dự án:

```bash
jmeter -n -t tests/stride-performance.jmx -l results.jtl
```

Kịch bản kiểm tra health, danh mục và chi tiết nhiều sản phẩm, phiên khách ẩn danh và tóm tắt giỏ hàng. Các yêu cầu chỉ đọc; có thể điều chỉnh `host`, `port`, `users`, `ramp_seconds` và `loops` trong User Defined Variables của test plan trước khi chạy.
