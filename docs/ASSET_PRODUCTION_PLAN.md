# 📋 Kế Hoạch Sản Xuất & Kiểm Định Asset 3D Production (33 GLB)

Tài liệu này kiểm kê trung thực tình trạng thực tế của bộ tài nguyên 3D trong dự án **Cat_fightclub** đối chiếu với gói tham chiếu `Cinematic_Concept_Asset_Pack_V2` (`asset_manifest.csv` và `README_VI.md`).

---

## 1. Kiểm kê trung thực (Honest Audit)

- **Số lượng file `.glb` production hiện có trong `public/models/`:** **`0 / 33`** (thư mục `public/models/` hiện chưa có file `.glb` nào).
- **Những gì thực sự có trong gói tải lên (`Cinematic_Concept_Asset_Pack_V2`):**
  - **33 ảnh PNG tham chiếu** — **KHÔNG** có mesh 3D `.glb`, **KHÔNG** có PBR texture maps (`albedo/normal/roughness/metalness`), **KHÔNG** có rigging hay animation:
    - `5` ảnh nhân vật riêng lẻ (`individual_character`, kích thước `506 × 506 px`) cắt từ lưới nhân vật.
    - `25` ảnh thumbnail nhỏ cắt từ catalog AI (`catalog_thumbnail`, kích thước `85–189 px`), độ phân giải thấp — chỉ dùng định hướng hình khối & bảng màu, **không** đạt chuẩn production.
    - `3` ảnh crop từ bối cảnh (`scene_crop`: `stepping_stones`, `lily_pads`, `path_junction`) còn dính nền xung quanh — cần tạo lại ảnh độc lập sạch nền ở độ phân giải `1024–2048 px`.
  - **33 prompt tiếng Anh** phục vụ tái tạo ảnh sạch độ phân giải cao và dựng mô hình 3D.
- **Giới hạn công cụ trong môi trường hiện tại:**
  - Môi trường này **không** cài đặt công cụ Image-to-3D tự động (Meshy, Tripo3D, Rodin, Blender AI pipeline…).
  - Theo nguyên tắc nghiêm ngặt: **KHÔNG giả lập file `.glb` bằng khối hình học cơ bản (primitives)**, **KHÔNG dùng ảnh PNG thay thế cho mô hình 3D**, và **KHÔNG báo cáo đã tạo 3D mesh khi chỉ có ảnh tham chiếu**.
  - Các mô hình `.glb` thật cần được sản xuất bằng công cụ 3D chuyên dụng (**Meshy / Tripo3D / Rodin / Blender**), kiểm định topology/UV/PBR/rig, sau đó đặt vào `public/models/<id>.glb`. Module `src/three/glbAssetPipeline.ts` đã sẵn sàng nạp và kiểm định tự động khi file `.glb` thật được đưa vào.

---

## 2. Danh sách đầy đủ 33 Asset `.glb` đang thiếu (`MISSING GLB`)

| # | ID | Category | Target GLB | Image Type | Size (px) | Status | Required Prep |
|---|---|---|---|---|---|---|---|
| 1 | `cottage_blue` | `buildings` | `public/models/cottage_blue.glb` | `catalog_thumbnail` | `149×136` | **MISSING GLB** | Tạo lại ảnh cô lập 1024–2048px (đa góc nhìn) từ prompt → dựng GLB PBR |
| 2 | `cottage_red` | `buildings` | `public/models/cottage_red.glb` | `catalog_thumbnail` | `135×136` | **MISSING GLB** | Tạo lại ảnh cô lập 1024–2048px (đa góc nhìn) từ prompt → dựng GLB PBR |
| 3 | `cottage_orange` | `buildings` | `public/models/cottage_orange.glb` | `catalog_thumbnail` | `132×136` | **MISSING GLB** | Tạo lại ảnh cô lập 1024–2048px (đa góc nhìn) từ prompt → dựng GLB PBR |
| 4 | `cottage_green` | `buildings` | `public/models/cottage_green.glb` | `catalog_thumbnail` | `131×136` | **MISSING GLB** | Tạo lại ảnh cô lập 1024–2048px (đa góc nhìn) từ prompt → dựng GLB PBR |
| 5 | `cottage_purple` | `buildings` | `public/models/cottage_purple.glb` | `catalog_thumbnail` | `133×136` | **MISSING GLB** | Tạo lại ảnh cô lập 1024–2048px (đa góc nhìn) từ prompt → dựng GLB PBR |
| 6 | `round_tree1` | `nature` | `public/models/round_tree1.glb` | `catalog_thumbnail` | `124×99` | **MISSING GLB** | Tạo lại ảnh cô lập 1024–2048px → dựng GLB + bản LOD xa |
| 7 | `round_tree2` | `nature` | `public/models/round_tree2.glb` | `catalog_thumbnail` | `113×92` | **MISSING GLB** | Tạo lại ảnh cô lập 1024–2048px → dựng GLB + bản LOD xa |
| 8 | `pine_tree` | `nature` | `public/models/pine_tree.glb` | `catalog_thumbnail` | `120×109` | **MISSING GLB** | Tạo lại ảnh cô lập 1024–2048px → dựng GLB + bản LOD xa |
| 9 | `bush` | `nature` | `public/models/bush.glb` | `catalog_thumbnail` | `98×101` | **MISSING GLB** | Tạo lại ảnh cô lập 1024–2048px → dựng GLB hỗ trợ GPU Instancing |
| 10 | `wildflower_cluster` | `nature` | `public/models/wildflower_cluster.glb` | `catalog_thumbnail` | `97×99` | **MISSING GLB** | Tạo lại ảnh cô lập 1024–2048px → dựng GLB nhẹ cho GPU Instancing |
| 11 | `grass_tuft` | `nature` | `public/models/grass_tuft.glb` | `catalog_thumbnail` | `85×97` | **MISSING GLB** | Tạo lại ảnh cô lập 1024–2048px → dựng GLB nhẹ cho GPU Instancing |
| 12 | `rock_cluster` | `nature` | `public/models/rock_cluster.glb` | `catalog_thumbnail` | `112×98` | **MISSING GLB** | Tạo lại ảnh cô lập 1024–2048px → dựng GLB + collision proxy |
| 13 | `stepping_stones` | `nature` | `public/models/stepping_stones.glb` | `scene_crop` | `89×64` | **MISSING GLB** | **Tạo lại ảnh sạch nền 1024–2048px** (loại bỏ nền bối cảnh) → dựng GLB |
| 14 | `lily_pads` | `nature` | `public/models/lily_pads.glb` | `scene_crop` | `89×63` | **MISSING GLB** | **Tạo lại ảnh sạch nền 1024–2048px** (không dính ô nước) → dựng GLB |
| 15 | `grass_tile_8m` | `terrain` | `public/models/grass_tile_8m.glb` | `catalog_thumbnail` | `129×111` | **MISSING GLB** | Tạo lại ảnh 1024–2048px chuẩn 8×8m liền mạch (`y=0`) → dựng GLB |
| 16 | `path_straight_8m` | `terrain` | `public/models/path_straight_8m.glb` | `catalog_thumbnail` | `110×104` | **MISSING GLB** | Tạo lại ảnh 1024–2048px chuẩn 8m trục Z liền mạch → dựng GLB |
| 17 | `path_junction` | `terrain` | `public/models/path_junction.glb` | `scene_crop` | `188×108` | **MISSING GLB** | **Tạo lại ảnh top-down sạch nền 1024–2048px** (không có nhà) → dựng GLB |
| 18 | `river_tile_8m` | `terrain` | `public/models/river_tile_8m.glb` | `catalog_thumbnail` | `128×109` | **MISSING GLB** | Tạo lại ảnh 1024–2048px đoạn sông 8m rộng 3.8m liền mạch → dựng GLB |
| 19 | `mountain_ridge` | `terrain` | `public/models/mountain_ridge.glb` | `catalog_thumbnail` | `154×124` | **MISSING GLB** | Tạo lại ảnh 1024–2048px dãy núi hậu cảnh → dựng GLB low-poly backdrop |
| 20 | `wood_bridge` | `buildings` | `public/models/wood_bridge.glb` | `catalog_thumbnail` | `150×111` | **MISSING GLB** | Tạo lại ảnh 1024–2048px (không có sông) → dựng GLB + mặt đi bộ |
| 21 | `fence_segment` | `props` | `public/models/fence_segment.glb` | `catalog_thumbnail` | `124×93` | **MISSING GLB** | Tạo lại ảnh 1024–2048px chuẩn dài 2m trục X → dựng GLB |
| 22 | `barrel` | `props` | `public/models/barrel.glb` | `catalog_thumbnail` | `100×86` | **MISSING GLB** | Tạo lại ảnh 1024–2048px → dựng GLB PBR gỗ + đai kim loại |
| 23 | `crate` | `props` | `public/models/crate.glb` | `catalog_thumbnail` | `103×91` | **MISSING GLB** | Tạo lại ảnh 1024–2048px → dựng GLB PBR hòm gỗ gia cố |
| 24 | `glowing_cube` | `props` | `public/models/glowing_cube.glb` | `catalog_thumbnail` | `96×93` | **MISSING GLB** | Tạo lại ảnh 1024–2048px → dựng GLB có emissive map ánh vàng |
| 25 | `lantern_post` | `props` | `public/models/lantern_post.glb` | `catalog_thumbnail` | `90×130` | **MISSING GLB** | Tạo lại ảnh 1024–2048px → dựng GLB có đèn lồng emissive |
| 26 | `teleport_pad` | `interactive` | `public/models/teleport_pad.glb` | `catalog_thumbnail` | `157×138` | **MISSING GLB** | Tạo lại ảnh 1024–2048px (không nướng hạt hiệu ứng) → dựng GLB |
| 27 | `cave_portal` | `interactive` | `public/models/cave_portal.glb` | `catalog_thumbnail` | `189×130` | **MISSING GLB** | Tạo lại ảnh 1024–2048px (cổng rỗng đi qua được) → dựng GLB |
| 28 | `tech_portal` | `interactive` | `public/models/tech_portal.glb` | `catalog_thumbnail` | `182×128` | **MISSING GLB** | Tạo lại ảnh 1024–2048px → dựng GLB kim loại + biểu tượng emissive |
| 29 | `character_cat` | `characters` | `public/models/character_cat.glb` | `individual_character` | `506×506` | **MISSING GLB** | Bổ sung ảnh trực diện/lưng/nghiêng A-pose 1024px → dựng GLB + Rig + Animation |
| 30 | `character_knight_blue` | `characters` | `public/models/character_knight_blue.glb` | `individual_character` | `506×506` | **MISSING GLB** | Tách khiên riêng, bổ sung góc nhìn A-pose 1024px → dựng GLB + Rig + Animation |
| 31 | `character_knight_purple` | `characters` | `public/models/character_knight_purple.glb` | `individual_character` | `506×506` | **MISSING GLB** | Tách khiên riêng, bổ sung góc nhìn A-pose 1024px → dựng GLB + Rig + Animation |
| 32 | `character_mage_red` | `characters` | `public/models/character_mage_red.glb` | `individual_character` | `506×506` | **MISSING GLB** | Bổ sung góc nhìn A-pose 1024px → dựng GLB + Rig + Animation |
| 33 | `character_mage_blue` | `characters` | `public/models/character_mage_blue.glb` | `individual_character` | `506×506` | **MISSING GLB** | Bổ sung góc nhìn A-pose 1024px → dựng GLB + Rig + Animation |

---

## 3. Quy trình kiểm định chất lượng (Production QA Gate) khi nhận `.glb` thật

Trước khi thay thế bất kỳ mô hình prototype nào trong `src/three/`, từng file `.glb` đặt tại `public/models/<id>.glb` phải vượt qua toàn bộ 6 cổng kiểm định sau (hỗ trợ kiểm tra tự động qua `validateGlbModel` trong `src/three/glbAssetPipeline.ts`):

1. **Tỷ lệ & Đơn vị (Scale & Units):**
   - Đơn vị chuẩn là **mét (1 unit = 1m)**; đã `Apply Scale (1, 1, 1)` và `Apply Rotation (0, 0, 0)` trước khi xuất GLB.
   - Chiều cao khớp mục tiêu (`characters`: `~1.7–2.1m`, `cottages`: `~5.5–6.5m`, `terrain tiles`: `8.0 × 8.0m`, `fence_segment`: dài `2.0m` trục X).
2. **Tâm trục (Pivot & Orientation):**
   - Pivot đặt tại **đáy giữa (`x = 0, y = 0, z = 0`)** (`minY` sai số không quá `±0.08m`).
   - Mặt trước nhân vật và nhà hướng chuẩn về **`+Z`** (khớp với hệ tọa độ Three.js của game).
3. **Vật liệu PBR (Physically Based Rendering):**
   - Dùng `MeshStandardMaterial` (hoặc `MeshPhysicalMaterial`) với texture **BaseColor (sRGB)**, **Normal**, **Roughness/Metalness** (Linear) đầy đủ; không có vật liệu bị đen hoặc bóng nhựa quá mức (`roughness` tối thiểu `0.15` trừ kim loại đánh bóng).
   - Bật `castShadow` / `receiveShadow` và hiệu chỉnh `envMapIntensity` (`0.75–1.15`) với HDRI trong `src/three/cinematicLighting.ts`.
4. **Va chạm (Collision Proxy):**
   - Kiểm tra kích thước bounding box khớp với `HOUSE_COLLIDERS`, `walkableHeightAt`, và các collider đơn giản (Box/Cylinder proxy) — không dùng mesh nhiều tam giác trực tiếp để tính va chạm.
5. **Rigging & Animation (Nhân vật):**
   - Nhân vật ở tư thế **A-pose** chuẩn, đối xứng, trọng lượng xương sạch (không rách lưới ở vai/hông).
   - Bao gồm tối thiểu các clip: `Idle`, `Run`, `Attack`, `Jump`, `Hit` (và socket tay cầm vũ khí nếu thay thế hệ `gear3d.ts`).
6. **Ngân sách tam giác & LOD (Triangle Budget & LOD):**
   - `grass_tuft / wildflower_cluster / props nhỏ`: `≤ 1,500 tris` (dùng `THREE.InstancedMesh`).
   - `trees / bushes / rocks`: `≤ 6,000 tris` (bọc bằng `createLodObject` ở khoảng cách `> 42m`).
   - `cottages / portals / characters`: `≤ 15,000 tris` (nén texture WebP/KTX2 hoặc 1024px để giữ ổn định 60fps trên trình duyệt).
