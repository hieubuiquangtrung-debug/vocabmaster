# VocabMaster 7.1.1 — Giữ mã học sinh hiện có, bỏ PIN

Bản FULL dựa trên 7.1. Hướng dẫn này thay thế hướng dẫn xác thực trong UPDATE_7_1.md và các bản cũ. Không cấp PIN, không sinh mã khác. Mã là ID tài liệu roster hiện tại, giữ nguyên chữ hoa/thường và số 0 đầu, chỉ bỏ khoảng trắng hai đầu. Dữ liệu học tập tiếp tục dùng cùng ID.

## Cài đặt
1. Dừng dev server, sao lưu project và Firestore Rules hiện hành. Giải nén ở vị trí khác.
2. Chép src, public, tests, api, server và các file cấu hình (package.json, package-lock.json, vite.config.ts, tsconfig*.json, index.html, firestore.rules) vào project hiện tại. Giữ .git, .vercel, .env*, node_modules. Nếu có chỉnh sửa riêng hãy đối chiếu trước.
3. `cd ~/VocabMaster && npm install --include=dev && npm run build`. Lockfile kế thừa chưa có firebase-admin; npm install cập nhật lockfile, commit cùng package.json nếu deploy qua Git.
4. Cấu hình backend nếu chưa làm, Publish Rules mới rồi redeploy API + frontend cùng phiên bản. Nên thử trên môi trường test trước.

## Backend Firebase/Vercel (bắt buộc)
- Firebase Console > Project settings > Service accounts > Firebase Admin SDK > Generate new private key. Chọn đúng project. Không gửi private key cho người khác, không commit Git, không bỏ vào public.
- Vercel > Project > Settings > Environment Variables: FIREBASE_SERVICE_ACCOUNT_JSON = toàn bộ nội dung JSON service account, chọn Production/Preview/Development phù hợp. Không dùng tiền tố VITE_. Redeploy sau khi cấu hình.
- Firebase Console > Firestore Database > Rules: sao lưu, đối chiếu và Publish firestore.rules mới. Nếu có quyền riêng do bạn thêm, gộp cẩn thận. Rules yêu cầu UID + studentCode claim + accountScheme roster-code-v1; không cho client đọc roster của người khác, credential và bộ đếm đăng nhập.
- Giáo viên vẫn đăng nhập email/mật khẩu, document teachers/{uid} như trước.

## Sử dụng
Học sinh nhập mã cũ chính xác như danh sách giáo viên, không cần PIN. Lần đăng nhập đầu, API kiểm tra roster và cấp UID mới trong transaction, tự ghi liên kết; lần sau dùng lại UID. Không đổi mã/ID hồ sơ. Phiên anonymous/PIN cũ cần đăng nhập lại. Teacher Studio > Quản lý phần thưởng hiển thị Chưa đăng nhập / Chờ đồng bộ / Đã đồng bộ. Không cần cấp mã hay nhập UID.

Thử một học sinh trên thiết bị cũ đang lưu xu, avatar, mở Thế giới nhỏ và đợi đồng bộ rồi thử thiết bị thứ hai. Hồ sơ cloud hiện có được ưu tiên, không cộng dồn hai ví. Dữ liệu chỉ lưu ở thiết bị khác không tự lấy được. Không xóa hoặc tái sử dụng mã hồ sơ cho người khác vì hồ sơ và quà gắn với mã. Không xóa dữ liệu local trước khi kiểm tra.

## Chạy thử local
- `npm run dev:account` (= npx vercel dev), link đúng project, cấu hình env Development. Nếu cấu hình lặp, Development Command là npm run dev.
- Sau khi site đã deploy 7.1.1, có thể chạy `VM_ACCOUNT_API_ORIGIN=https://vocabmaster-topaz.vercel.app npm run dev` để proxy API đến site thật; chỉ dùng đúng domain của bạn, dữ liệu thật. Không gửi mã đến domain lạ.
- npm run dev đơn thuần vẫn chỉ chạy Vite frontend, không có API. Không có chế độ bỏ qua xác thực.

## Bảo mật và giới hạn
Mã học sinh là thông tin xác thực duy nhất: ai biết/đoán được mã có thể đăng nhập. Không phù hợp nếu mã là tên/số thứ tự dễ đoán hoặc công khai. Chỉ sử dụng khi chấp nhận rủi ro này; nếu không cần dùng PIN hoặc mã ngẫu nhiên bí mật. Không chia sẻ danh sách mã với HS. API giới hạn 20 mã sai trên mỗi IP trong 15 phút (Firestore transaction, HMAC IP bằng server key, x-vercel-forwarded-for trên Vercel; nhiều HS dùng chung mạng có thể bị chặn chung). Nên bật thêm Vercel Firewall/rate limit, có thể cấu hình Firestore TTL cho expiresAt của student_login_limits. Không ngăn được tấn công phân tán hoặc người biết mã. Chưa có chống gian lận Coins phía server hoàn chỉnh. Không ghi mã/token vào log. Đồng bộ bài đang làm như 7.1; Arcade chưa có cloud resume.

## Kiểm thử
Unit test transaction mock, TypeScript, các test cũ; không phải kiểm thử Firebase thật. Chưa xác minh full build (native binding Linux thiếu), Vercel, Firebase Rules emulator, iPad hay đồng bộ thực tế. Firebase Admin cần được cài trên máy/deploy bằng npm install. App.tsx vẫn @ts-nocheck từ bản trước. Không cần tạo project mới.
