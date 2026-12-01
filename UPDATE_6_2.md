# VocabMaster 6.2 – Avatar & Fashion World

Nguồn: ZIP VocabMaster.zip được cung cấp ngày 01/12/2026; tích hợp trực tiếp Starter Fashion Pack 6.1.1, không lấy App.tsx từ phiên bản cũ. Không cài thư viện mới. Không thay đổi Firebase project/config.

## Cài đặt
- Sao lưu source và dữ liệu hiện tại. Giải nén vào thư mục mới, KHÔNG copy đè node_modules, .git, dist, hoặc thay cấu hình hosting.
- Chạy `npm ci` (hoặc `npm install` nếu lockfile thiếu native optional dependency), `npm run build`, `npm run dev`.
- Để cập nhật repo hiện tại, copy `src/`, `public/avatar-assets/`, `tests/`, `firestore.rules` và `UPDATE_6_2.md` từ package. Giữ các file cấu hình/deployment riêng của repo. Không xóa dữ liệu localStorage của học sinh.
- Test trên một học sinh thử nghiệm trước khi deploy production.

## Tính năng
- Avatar Studio: 24 assets PNG đúng canvas 1024²; 6 màu da, 5 màu tóc, 2 kiểu mắt, 2 kiểu lông mày, 3 biểu cảm miệng. Dynamic base switching khi mặc áo dài tay. Mặc thử, hoàn tác 1 bước, ngẫu nhiên chỉ dùng đồ sở hữu, đặt mặc định, lưu.
- Fashion Shop / My Wardrobe: giữ ví Coins cũ, xác nhận mua, chặn mua trùng/không đủ xu trong logic ứng dụng, preview đồ chưa mua nhưng không thể lưu khi còn đồ chưa sở hữu. Giá lấy từ manifest 6.1.1 (có thể chỉnh src/avatar-catalog.json; nếu chỉnh catalog nhớ cập nhật public/avatar-assets/manifest.json đồng nhất).
- Nhân vật trên lối vào Thế giới nhỏ, thanh hồ sơ lúc học, Pet World. Animation chớp mắt, nổi nhẹ và bling; giảm chuyển động theo prefers-reduced-motion. Chưa thêm biểu cảm phản ứng riêng theo từng đáp án hoặc bảng xếp hạng.
- Giữ các trường avatar emoji, accessory, pet, XP, coins, inventory, room, decorations, bonusCard, claims và localStorage key cũ. Tính năng Rewards Shop cũ vẫn hoạt động; Grammar Practice có thưởng sau khi lưu bài thành công, cùng quy tắc một lần/set/mode/ngày.

## Firebase (đọc trước khi publish Rules)
Source hiện đăng nhập bằng mã roster + Firebase anonymous, không có identity ổn định giữa các máy. Rules gốc không cho truy cập arcade_profiles. Không tự liên kết UID từ mã học sinh vì người biết mã có thể chiếm hồ sơ. Bản này hỗ trợ đồng bộ có giới hạn: chỉ UID đã được giáo viên liên kết chính xác vào roster/{studentCode}.authUid mới được đọc/ghi profile. Người chưa liên kết vẫn tạo/mua/lưu avatar local, có trạng thái rõ ràng. Nếu muốn thử cloud trên một máy: Firebase Console > Firestore > Rules, lưu bản Rules cũ, review và publish firestore.rules mới. Học sinh vào Thế giới nhỏ, sao chép UID ở mục thông tin liên kết. Giáo viên xác minh học sinh thật, vào Firestore roster/{studentCode} và thêm/sửa authUid (string) bằng UID đó, sau đó học sinh bấm thử đồng bộ lại. Không làm bước này hàng loạt nếu chưa có quy trình xác thực. Không đăng nhập Google tự động hoặc thay đổi cách đăng nhập hiện tại.
- Rules mới loại bỏ quyền anonymous tự ghi authUid, giữ quyền teacher sửa roster. Các rule nội dung/kết quả cũ giữ nguyên hành vi, hợp nhất block trùng. Các rule kết quả và roster get vẫn tương đối rộng như bản gốc; không phải audit bảo mật toàn bộ app.
- Nhật ký thao tác local + Firestore transaction chống áp dụng lặp ID trong cửa sổ 1500 thao tác, và claim thưởng trong cửa sổ 500 claim. Mua offline hiển thị tạm; giao dịch không đủ xu khi server xử lý sẽ bị từ chối và thông báo. Lần đồng bộ đầu: nếu chưa có cloud thì lấy profile local làm gốc; nếu đã có cloud thì ưu tiên số dư cloud, merge XP/đồ/claims legacy. Cần kiểm tra profile cũ trước migration, sao lưu nếu đã có arcade_profiles từ rules khác.
- Rules kiểm tra chủ sở hữu và cấu trúc/số dư không âm; chưa ngăn sửa điểm bằng DevTools trên chính tài khoản. Muốn chống gian lận và bảo đảm đa thiết bị, cần backend/Cloud Functions xác thực kết quả, giao dịch server-side và identity ổn định (ví dụ custom token sau xác thực), chưa thực hiện ở bản này. Không mở quyền write chung cho mọi anonymous account.

## Kiểm tra
- `node tests/avatar-profile-test.mjs`: PASS kiểm thử logic mua đồ, mua trùng, thiếu xu, claim thưởng, patch profile, feed, đường dẫn 24 assets.
- `node node_modules/typescript/bin/tsc -b --force --pretty false`: exit 0 trên source mới.
- Kiểm tra ảnh ghép mẫu và kích thước PNG. Fitting/màu/biểu cảm là xử lý ảnh xấp xỉ; chưa thử mọi tổ hợp.
- Vite full build chưa chạy được trong Linux sandbox vì ZIP cung cấp native dependencies macOS ARM; thiếu @rolldown/binding-linux-x64-gnu. Chưa chạy Firebase Emulator, chưa publish Rules, chưa thử trên iPad/Safari thật. Cần kiểm thử trước deploy.
