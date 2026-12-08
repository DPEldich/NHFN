# nhfnphnn

Blog cá nhân dùng Astro và Markdown. Website đọc bài viết và ảnh từ các file trong repo rồi tạo sẵn các trang HTML khi build.

## Chạy trên máy

Cài Node.js 24 rồi chạy:

```sh
npm ci
npm run dev
```

Mở địa chỉ mà Astro in ra trong terminal. Dùng `npm run check` để kiểm tra mã nguồn và `npm run build` để tạo website trong `dist/`.

## Đăng bài có ảnh

1. Tạo thư mục `src/content/posts/ten-bai-viet/`. Tên thư mục sẽ là phần cuối của URL bài viết. Dùng chữ thường không dấu và dấu gạch nối.
2. Tạo `index.md` trong thư mục đó. Dùng mẫu bên dưới hoặc sao chép `src/content/posts/bat-dau-tu-mot-trang-trang/index.md`.
3. Chép ảnh vào cùng thư mục với `index.md` rồi chèn cú pháp ảnh vào bài.
4. Xem lại bằng `npm run dev`. Khi sẵn sàng, commit và push bài cùng ảnh lên nhánh `main`.

```markdown
---
title: Tiêu đề bài viết
description: Một câu giới thiệu ngắn cho danh sách bài.
date: '2026-12-08'
---

Nội dung bài viết.

![Mô tả nội dung ảnh](./ten-anh.jpg)
```

Thêm `draft: true` vào phần đầu file để xem bản nháp khi chạy `npm run dev`. Bản build sẽ bỏ qua bài nháp. Với repo công khai, hãy giữ file nháp trên máy cho đến khi sẵn sàng chia sẻ.

## Bật GitHub Pages

Trong repo `DPEldich/NHFN`, mở **Settings → Pages**, rồi chọn **GitHub Actions** ở mục **Source**. Mở **Actions → Blog GitHub Pages** và chạy workflow trên `main` để triển khai lần đầu. Sau đó, mỗi lần cập nhật `main`, workflow sẽ tự kiểm tra, build và triển khai blog.

Địa chỉ mặc định của repo này là `https://dpeldich.github.io/NHFN/`. Nếu chuyển sang tên miền riêng, cập nhật `site` trong `astro.config.mjs` và đặt `ASTRO_BASE` thành `/` trong workflow.
