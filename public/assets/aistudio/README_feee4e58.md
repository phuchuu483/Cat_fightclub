# 🐱 Mèo vs Chó 3D — Gói Game & Tài Nguyên 3D (Offline Bundle)

Gói hoàn chỉnh, gọn nhẹ (không cần `node_modules` nặng), chạy **100% offline** với đầy đủ đồ họa 3D Three.js, hệ thống nhân vật điêu khắc, vũ khí & trang bị 3D, bản đồ làng-rừng 68×68 và bộ âm thanh Web Audio tổng hợp.

---

## 🚀 Cách chạy nhanh

1. **Cách 1 (Windows — 1 click):** Nhấp đúp vào file `PLAY.bat` (tự mở trình duyệt tại `http://127.0.0.1:8765` và khởi chạy server Node.js).
2. **Cách 2 (Terminal / PowerShell):**
   ```bash
   node server.js
   ```
   Sau đó mở trình duyệt tại `http://127.0.0.1:8765`.

> Yêu cầu: Đã cài đặt **Node.js** (v18+ khuyến nghị) và trình duyệt hỗ trợ WebGL.

---

## 📁 Cấu trúc thư mục

```text
meo-vs-cho-3d/
├── index.html                    # Giao diện trò chơi (HUD, Minimap, Pause, Kill Feed, Skin Picker)
├── style.css                     # Phong cách pastel/tactical responsive 16:9
├── server.js                     # Static HTTP server (Node.js, zero dependencies, no-cache)
├── PLAY.bat                      # Trình khởi chạy nhanh cho Windows
├── manifest.json                 # Danh mục file, dung lượng và danh sách tài nguyên 3D/Audio
├── README.md                     # Hướng dẫn sử dụng
└── assets/
    ├── js/
    │   ├── game3d.js             # Vòng lặp game, Battle Royale, Combat, Camera, Minimap, Juice 60fps
    │   ├── characters3d.js       # Mô hình 3D Mèo & Chó điêu khắc + 6 Skin Mèo + 6 Skin Chó
    │   ├── gear3d.js             # 4 Vũ khí 3D (SMG, Shotgun, Kiếm, Bazooka) + 4 Trang bị + Hòm tiếp tế
    │   ├── world3d.js            # Bản đồ 68x68 (5 ngôi nhà, 30 cây, 2 hồ nước, 4 bệ lò xo, vòng bo)
    │   ├── dogAI.js              # Trí tuệ nhân tạo Chó (rượt đuổi, né vật cản, gọi bầy, Sói biến hình)
    │   └── audio3d.js            # Bộ tổng hợp Web Audio API (44 hiệu ứng SFX + nhạc nền 3 lớp)
    └── vendor/
        └── three/
            ├── three.module.js   # Three.js ES Module runtime
            ├── three.core.js     # Three.js core module
            └── LICENSE           # Giấy phép MIT của Three.js
```

---

## 🧩 Tái sử dụng từng module tài nguyên 3D

Tất cả các module trong `assets/js/` là ES Module độc lập và đã trỏ sẵn tới `../vendor/three/three.module.js`:

- **Nhân vật & Skin (`assets/js/characters3d.js`):**
  ```js
  import { buildCatMesh, buildDogMesh, CAT_SKINS, DOG_SKINS, applyCatSkin, applyDogSkin } from "./assets/js/characters3d.js";
  const cat = buildCatMesh();
  applyCatSkin(cat, "cyber");
  scene.add(cat.root);
  ```
- **Trang bị & Vũ khí 3D (`assets/js/gear3d.js`):**
  ```js
  import { WEAPON_TYPES, GEAR_TYPES, attachGearSlots, syncGearVisuals, setGearBipedal, createLootCrateMesh } from "./assets/js/gear3d.js";
  const slots = attachGearSlots(cat.root, false);
  syncGearVisuals(slots, { weapon: "bazooka", armor: true, helmet: true });
  setGearBipedal(slots, 1.0, false); // Tư thế đứng 2 chân cầm vũ khí
  ```
- **Bản đồ 68×68 & Vòng bo (`assets/js/world3d.js`):**
  ```js
  import { buildWorld, createStormRing, updateStormRing, houses, trees, platforms, obstacles } from "./assets/js/world3d.js";
  const { clouds, jumpPadMeshes } = buildWorld(scene);
  const storm = createStormRing(scene);
  updateStormRing(storm, 0, 0, 36, 0);
  ```
- **Âm thanh Web Audio (`assets/js/audio3d.js`):**
  ```js
  import { audio } from "./assets/js/audio3d.js";
  audio.startBgm("adventure"); // "adventure" | "battle" | "finalZone"
  audio.bazookaFire();
  audio.explosion();
  ```
