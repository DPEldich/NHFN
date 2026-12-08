---
title: Bắt đầu từ một trang trắng
description: Bài mẫu để thử cách một ghi chú Markdown trở thành bài viết có ảnh trên blog.
date: '2026-12-08'
---

Mỗi bài viết trên blog nằm trong một thư mục riêng. Trong thư mục đó có một file `index.md` chứa nội dung và những hình ảnh mình muốn dùng trong bài.

## Thêm ảnh vào bài

Chép ảnh vào cùng thư mục với `index.md`, rồi chèn một dòng như sau. Phần trong dấu ngoặc vuông mô tả ảnh cho người dùng trình đọc màn hình.

```markdown
![Những triền đồi thông trong sương sớm](./rung-thong.jpg)
```

![Những triền đồi thông trong sương sớm](./rung-thong.jpg)

## Xem lại rồi đăng

Chạy `npm run dev` để xem bài trên máy. Khi bài đã sẵn sàng, đưa cả thư mục bài lên Git. Sau khi GitHub Pages đã được bật, website sẽ tự cập nhật mỗi lần có thay đổi trên nhánh `main`.
