<div align="center">

<img src="app/icon.svg" width="72" alt="Biểu tượng mèo cam">

# Góc mèo

**Chín chú mèo, một chiếc lược và một buổi chiều rảnh rỗi.**

Vuốt má, chải lông và chơi cùng mèo ngay trong trình duyệt bằng chuột hoặc ngón tay.

[Chạy thử](#chạy-thử) · [Cách chơi](#cách-chơi) · [Mô hình 3D](#mô-hình-3d) · [Giấy phép](#giấy-phép)

</div>

![Giao diện Góc mèo với Cam mướp trên đệm vải, thanh tâm trạng và các dụng cụ chăm sóc](docs/goc-meo.webp)

## Chạy thử

Cài **Node.js 22 LTS** hoặc **24 LTS** và Git. Kho đã có sẵn mô hình, ảnh và âm thanh. Bạn có thể chơi ngay sau khi cài các gói npm, không cần cài Blender.

```sh
git clone https://github.com/lazyboytql/petting-simulator.git
cd petting-simulator
npm ci
npm run dev
```

Mở [Góc mèo 3D](http://localhost:3000/) trong trình duyệt. Nếu máy chạy chậm, thử [chế độ 2D](http://localhost:3000/?mode=2d).

## Cách chơi

| Dụng cụ | Thao tác | Phản ứng của mèo |
| --- | --- | --- |
| ✋ Vuốt | Giữ và rê nhẹ trên má, đỉnh đầu hoặc lưng | Mèo rừ rừ và tăng độ thân thiết |
| 🪮 Chải lông | Kéo lược dọc theo lưng | Lông rẽ theo tay, vài sợi cùng màu rơi xuống đệm |
| 🪶 Cần câu | Kéo lông vũ quanh đầu mèo | Trong bản 3D, hai chân trước thay nhau vươn theo mồi |
| 🔴 Laser | Di chuyển chấm đỏ trên đệm | Mèo quay đầu và dịch người theo chấm sáng |
| 🥫 Pate | Nhấn một lần để cho ăn | Tăng 20 điểm hạnh phúc, giảm 30 điểm tức giận |

Chọn khung mèo rồi nhấn <kbd>Space</kbd> để vuốt lưng hoặc <kbd>T</kbd> để chạm đuôi. Đuôi là vùng nhạy cảm nhất. Khi cơn giận đạt 100%, game sẽ thử mở một video YouTube trong thẻ mới.

**Muốn mèo ngủ?** Vuốt đúng chỗ ít nhất 8 lần liên tiếp. Khi hạnh phúc đạt 90% trở lên và cơn giận về 0%, để mèo nghỉ 4–5 giây. Chạm nhẹ để đánh thức.

![Ragdoll trên đệm hồng, Xiêm trên nền xanh và Bengal trên nền đất nung](docs/bo-suu-tap.webp)

Bạn có thể đặt tên cho từng bé, đổi bối cảnh hoặc bật chế độ thư giãn toàn màn hình. Tên, tâm trạng, độ thân thiết và thành tựu được lưu trong trình duyệt bằng `localStorage`. Đổi trình duyệt, tên miền hoặc cổng sẽ dùng vùng lưu khác.

## Mô hình 3D

Game dùng **Next.js 16**, **React 19** và **Three.js**. Mỗi mèo có bộ xương riêng, gồm thân, cổ, đầu, hai tai và bảy khớp đuôi. Vùng chạm bám theo bề mặt đang chuyển động.

| Muốn chỉnh | Xem tệp |
| --- | --- |
| Giống mèo, độ dài lông và đường cong đuôi | [breeds.js](components/pet/breeds.js) |
| Chuyển động và nhận diện điểm chạm | [OrangeTrial.js](components/pet/OrangeTrial.js) · [coatPicker.js](components/pet/coatPicker.js) |
| Sợi lông và hiệu ứng chải | [orangeFur.js](components/pet/orangeFur.js) · [looseFur.js](components/pet/looseFur.js) |
| Chân mèo khi chơi cần câu | [featherPaws.js](components/pet/featherPaws.js) |
| Tâm trạng và thành tựu | [mood.js](systems/mood.js) · [awards.js](systems/awards.js) |

<details>
<summary>Dựng lại mô hình bằng Blender</summary>

Chạy [tools/orange.py](tools/orange.py) từ thư mục gốc bằng Python 3.11 có `bpy==5.0.1` và NumPy. Cần có Node.js trong PATH để đọc thông số giống mèo.

```sh
python -m pip install bpy==5.0.1 numpy
python tools/orange.py orange
python tools/orange.py british-longhair
```

Thay tên giống bằng mã trong [breeds.js](components/pet/breeds.js). Mỗi lần chạy sẽ ghi lại `tools/<id>.blend` và `public/<id>.glb`. Hãy lưu riêng các chỉnh sửa thủ công trước khi chạy. Git chỉ theo dõi tập lệnh và các tệp GLB dùng trong game.

</details>

## Kiểm thử và chạy bản phát hành

```sh
npm test
npm run build
npm start
```

Các [bài kiểm thử](tests) kiểm tra cấu trúc mô hình, vùng chạm khi mèo chuyển động, hiệu ứng lông, tâm trạng và thành tựu.

## Giấy phép

Mã nguồn theo [giấy phép MIT](LICENSE). Bản ghi tiếng mèo của Dan Crosby và Peter Hull có giấy phép Creative Commons riêng. Xem [nguồn âm thanh và điều kiện sử dụng](public/audio/README.md).

