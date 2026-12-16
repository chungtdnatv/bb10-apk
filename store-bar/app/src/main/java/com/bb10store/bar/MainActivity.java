package com.bb10store.bar;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.BaseAdapter;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ListView;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.List;

/**
 * Store Bar: đọc catalog.json từ site, tải APK về /sdcard/BB10Store,
 * kiểm SHA-256 rồi mở trình cài đặt của hệ thống. Cũng báo khi chính Store Bar có bản mới.
 */
public class MainActivity extends Activity {

    private static final String CATALOG_PATH = "/catalog.json";
    private static final int PAD_DP = 12;
    private static final long PROGRESS_STEP = 262144;

    private final List<JSONObject> apps = new ArrayList<JSONObject>();
    private JSONObject bar; // Store Bar trong catalog, null nếu chưa có
    private TextView status;
    private Button barButton;
    private AppAdapter adapter;
    private File downloadDir;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        downloadDir = new File(Environment.getExternalStorageDirectory(), "BB10Store");

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(dp(PAD_DP), dp(PAD_DP), dp(PAD_DP), dp(PAD_DP));

        TextView title = new TextView(this);
        title.setText("BB10 Store");
        title.setTextSize(22);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        root.addView(title);

        status = new TextView(this);
        status.setTextSize(14);
        root.addView(status);

        barButton = button("Cập nhật Store Bar", v -> {
            if (bar != null) install(bar, "Store Bar");
        });
        barButton.setVisibility(View.GONE);
        root.addView(barButton);

        root.addView(button("Làm mới danh sách", v -> loadCatalog()));

        adapter = new AppAdapter();
        ListView list = new ListView(this);
        list.setAdapter(adapter);
        root.addView(list, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));

        setContentView(root);
        loadCatalog();
    }

    @Override
    protected void onResume() {
        super.onResume();
        // Sau khi cài xong, trạng thái "đã cài / có bản mới" cần làm mới.
        if (adapter != null) adapter.notifyDataSetChanged();
        updateBarUi();
    }

    private void loadCatalog() {
        status.setText("Đang tải danh sách…");
        new Thread(() -> {
            try {
                JSONObject cat = new JSONObject(httpGetString(siteBase() + CATALOG_PATH));
                JSONArray arr = cat.optJSONArray("apps");
                List<JSONObject> items = new ArrayList<JSONObject>();
                if (arr != null) {
                    for (int i = 0; i < arr.length(); i++) items.add(arr.getJSONObject(i));
                }
                JSONObject newBar = cat.optJSONObject("bar");
                runOnUiThread(() -> {
                    apps.clear();
                    apps.addAll(items);
                    bar = newBar;
                    adapter.notifyDataSetChanged();
                    updateBarUi();
                    status.setText(apps.isEmpty() ? "Store chưa có ứng dụng." : apps.size() + " ứng dụng");
                });
            } catch (Exception e) {
                runOnUiThread(() -> status.setText("Không tải được danh sách: " + e.getMessage()));
            }
        }).start();
    }

    private void updateBarUi() {
        if (bar != null && bar.optInt("versionCode", 0) > BuildConfig.VERSION_CODE) {
            barButton.setText("Cập nhật Store Bar lên v" + bar.optString("versionName"));
            barButton.setVisibility(View.VISIBLE);
        } else {
            barButton.setVisibility(View.GONE);
        }
    }

    private void install(final JSONObject item, final String label) {
        status.setText("Đang tải " + label + "…");
        new Thread(() -> {
            try {
                File apk = download(item, label);
                runOnUiThread(() -> {
                    status.setText("Đã tải xong " + label + ". Mở trình cài đặt.");
                    openInstaller(apk);
                });
            } catch (Exception e) {
                runOnUiThread(() -> status.setText("Lỗi tải " + label + ": " + e.getMessage()));
            }
        }).start();
    }

    /** Tải APK, vừa tải vừa tính SHA-256; sai hash thì xóa file và báo lỗi. */
    private File download(JSONObject item, String label) throws Exception {
        String rel = item.getString("url");
        String fileName = rel.substring(rel.lastIndexOf('/') + 1);
        downloadDir.mkdirs();
        File out = new File(downloadDir, fileName);

        MessageDigest md = MessageDigest.getInstance("SHA-256");
        HttpURLConnection conn = open(siteBase() + "/" + rel);
        long total = conn.getContentLength();
        InputStream in = conn.getInputStream();
        FileOutputStream fos = new FileOutputStream(out);
        try {
            byte[] buf = new byte[16384];
            long done = 0;
            long lastReport = 0;
            int n;
            while ((n = in.read(buf)) != -1) {
                fos.write(buf, 0, n);
                md.update(buf, 0, n);
                done += n;
                if (total > 0 && done - lastReport >= PROGRESS_STEP) {
                    lastReport = done;
                    final int pct = (int) Math.min(100, done * 100 / total);
                    runOnUiThread(() -> status.setText("Đang tải " + label + ": " + pct + "%"));
                }
            }
        } finally {
            fos.close();
            in.close();
            conn.disconnect();
        }

        String sha = hex(md.digest());
        if (!sha.equalsIgnoreCase(item.optString("sha256"))) {
            out.delete();
            throw new IOException("SHA-256 không khớp, file có thể bị hỏng");
        }
        return out;
    }

    private void openInstaller(File apk) {
        Intent i = new Intent(Intent.ACTION_VIEW);
        i.setDataAndType(Uri.fromFile(apk), "application/vnd.android.package-archive");
        try {
            startActivity(i);
        } catch (ActivityNotFoundException e) {
            status.setText("Không tìm thấy trình cài đặt APK trên máy.");
        }
    }

    private void openApp(String pkg) {
        Intent i = getPackageManager().getLaunchIntentForPackage(pkg);
        if (i != null) startActivity(i);
    }

    private PackageInfo installedInfo(String pkg) {
        try {
            return getPackageManager().getPackageInfo(pkg, 0);
        } catch (PackageManager.NameNotFoundException e) {
            return null;
        }
    }

    private class AppAdapter extends BaseAdapter {
        @Override public int getCount() { return apps.size(); }
        @Override public Object getItem(int pos) { return apps.get(pos); }
        @Override public long getItemId(int pos) { return pos; }

        @Override
        public View getView(int pos, View convert, ViewGroup parent) {
            final JSONObject item = apps.get(pos);
            final String pkg = item.optString("id");
            final String name = item.optString("name", pkg);
            final int code = item.optInt("versionCode");
            PackageInfo inst = installedInfo(pkg);
            final boolean canOpen = inst != null && inst.versionCode >= code;

            LinearLayout row = new LinearLayout(MainActivity.this);
            row.setOrientation(LinearLayout.HORIZONTAL);
            row.setGravity(Gravity.CENTER_VERTICAL);
            row.setPadding(0, dp(8), 0, dp(8));

            String state;
            if (inst == null) state = "Chưa cài";
            else if (canOpen) state = "Đã cài v" + inst.versionName;
            else state = "Đã cài v" + inst.versionName + " · có bản mới";

            TextView info = new TextView(MainActivity.this);
            info.setTextSize(15);
            info.setText(name + "\nv" + item.optString("versionName") + " · " + state);
            row.addView(info, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

            Button btn = button(canOpen ? "Mở" : (inst == null ? "Cài" : "Cập nhật"), v -> {
                if (canOpen) openApp(pkg);
                else install(item, name);
            });
            row.addView(btn, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
            return row;
        }
    }

    private Button button(String text, View.OnClickListener listener) {
        Button b = new Button(this);
        b.setText(text);
        b.setOnClickListener(listener);
        return b;
    }

    private int dp(int value) {
        return (int) (value * getResources().getDisplayMetrics().density + 0.5f);
    }

    private static String siteBase() {
        String u = BuildConfig.STORE_URL;
        while (u.endsWith("/")) u = u.substring(0, u.length() - 1);
        return u;
    }

    private static HttpURLConnection open(String url) throws IOException {
        HttpURLConnection conn = (HttpURLConnection) new URL(url).openConnection();
        conn.setConnectTimeout(15000);
        conn.setReadTimeout(30000);
        int code = conn.getResponseCode();
        if (code != 200) {
            conn.disconnect();
            throw new IOException("HTTP " + code);
        }
        return conn;
    }

    private static String httpGetString(String url) throws IOException {
        HttpURLConnection conn = open(url);
        InputStream in = conn.getInputStream();
        try {
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            byte[] buf = new byte[4096];
            int n;
            while ((n = in.read(buf)) != -1) bo.write(buf, 0, n);
            return new String(bo.toByteArray(), "UTF-8");
        } finally {
            in.close();
            conn.disconnect();
        }
    }

    private static String hex(byte[] bytes) {
        StringBuilder sb = new StringBuilder();
        for (byte b : bytes) sb.append(String.format("%02x", b & 0xff));
        return sb.toString();
    }
}
