# VocabMaster 6.3 – Sport & Street + Free Color Studio

Patch dành cho VocabMaster 6.2 Avatar & Fashion World. Không thay cả thư mục src/public. Giải nén ZIP và chép các file/thư mục bên trong vào đúng đường dẫn của project hiện tại (gộp thư mục, chỉ ghi đè file trùng tên). Không thay App.tsx, Firebase Rules, package.json hay node_modules.

- Giữ nguyên 24 ID và giá của vật phẩm cũ, thêm 16 vật phẩm. Tất cả học sinh đều có thể chọn bất kỳ bộ sưu tập nào.
- Avatar Studio, Fashion Shop và Wardrobe có bộ lọc Sport & Street / Miễn phí / Tất cả.
- Chọn Lavender Tee, Cream Shorts hoặc Everyday Shoes trong mục Áo, Quần hoặc Giày để hiện 12 màu nhanh và color picker RGB tùy ý. Lưu nhân vật để giữ màu; màu không mất Coins. Màu gốc khôi phục màu PNG. Món trả phí không bị nhuộm, không ảnh hưởng màu da.
- Không cần sửa Firebase Rules nếu đang dùng 6.2; màu lưu trong look.clothingColors và đồng bộ theo cơ chế hiện có khi UID đã liên kết. Không thêm tài khoản mới, không reset XP/Coins/inventory. Các trường thiếu ở hồ sơ cũ được xử lý tương thích.
- Vật phẩm mới sử dụng khuôn fitted 6.1.1 với họa tiết mới và vector phụ kiện; chưa kiểm thử mọi tổ hợp. Giá vật phẩm mới là đề xuất. Giày miễn phí dùng khuôn slip-on, có đường chỉ khác.

Kiểm tra: `npm run build`, `npm run dev`; nếu muốn chạy test logic: `node tests/avatar-profile-test.mjs`. TypeScript và test logic đã đạt; build Linux không chạy vì node_modules nguồn chỉ có binding macOS ARM. Chưa kiểm thử Safari/iPad hay Firebase thực tế. Sao lưu project trước khi chép.
