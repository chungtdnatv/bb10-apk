# BB10 Store

Trang tĩnh cho Vercel (root: `store`, output: `public`).

## Đăng bản mới

```bash
cd store
node scripts/publish.mjs bar ../store-bar/app/build/outputs/apk/release/app-release.apk
node scripts/publish.mjs app path/to/app.apk --name "Tên app" --desc "Mô tả"
```

Script ghi APK vào `public/apps/` hoặc `public/bar/` và cập nhật `public/catalog.json` (kèm SHA-256). Metadata đọc bằng aapt2 từ Android build-tools; có thể ghi đè bằng `--id`, `--code`, `--version`.

Sau đó commit và deploy lại Vercel.

## Store Bar

- Địa chỉ site mặc định nằm trong `store-bar/app/build.gradle` (`storeUrl`). Đổi trước khi build: `./gradlew assembleRelease -PstoreUrl=https://<project>.vercel.app`.
- Build release cần biến môi trường `BAR_KEYSTORE`, `BAR_KEYSTORE_PASS`, `BAR_KEY_ALIAS`, `BAR_KEY_PASS`. Keystore nằm ngoài repo tại `~/.bb10-store/bar-release.jks`.
- **Sao lưu keystore**. Mất keystore thì bản cập nhật không cài đè được lên bản cũ.
- `local.properties` là cấu hình máy, không commit.
