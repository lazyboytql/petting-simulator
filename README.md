<div align="center">

<img src="app/icon.svg" width="72" alt="Biểu tượng mèo cam">

# Góc mèo

**Chín chú mèo, một chiếc lược và một buổi chiều rảnh rỗi.**

Vuốt má, chải lông và chơi cùng mèo ngay trong trình duyệt bằng chuột hoặc ngón tay.

**[🐾 Chơi ngay bản 3D](https://petting-simulator.vercel.app/)** · [Chơi bản 2D](https://petting-simulator.vercel.app/?mode=2d)

[Cách chơi](#cách-chơi) · [Chạy trên máy](#chạy-trên-máy) · [Mô hình 3D](#mô-hình-3d) · [Giấy phép](#giấy-phép)

</div>

![Giao diện Góc mèo với Cam mướp trên đệm vải, thanh tâm trạng và các dụng cụ chăm sóc](docs/goc-meo.webp)

## Cách chơi

Chọn một bé mèo, nhấn giữ rồi rê nhẹ trên má hoặc lưng. Thử làm quen với cả chín bé để mở khóa thành tựu **Vuốt đủ 9 giống mèo**.

| Dụng cụ | Thao tác | Phản ứng của mèo |
| --- | --- | --- |
| ✋ Vuốt | Giữ và rê nhẹ trên má, đỉnh đầu hoặc lưng | Mèo rừ rừ và tăng độ thân thiết |
| 🪮 Chải lông | Kéo lược dọc theo lưng | Lông rẽ theo tay, vài sợi cùng màu rơi xuống đệm |
| 🪶 Cần câu | Kéo lông vũ quanh đầu mèo | Trong bản 3D, hai chân trước thay nhau vươn theo mồi |
| 🔴 Laser | Di chuyển chấm đỏ trên đệm | Mèo quay đầu và dịch người theo chấm sáng |
| 🥫 Pate | Nhấn một lần để cho ăn | Tăng 20 điểm hạnh phúc, giảm 30 điểm tức giận |

Chọn khung mèo rồi nhấn <kbd>Space</kbd> để vuốt lưng hoặc <kbd>T</kbd> để chạm đuôi. Đuôi là vùng nhạy cảm nhất. Khi cơn giận đạt 100%, vuốt đầu, má hoặc lưng đến khi mức giận còn 30% hoặc thấp hơn để mèo hết dỗi.

**Muốn mèo ngủ?** Vuốt đúng chỗ ít nhất 8 lần liên tiếp. Khi hạnh phúc đạt 90% trở lên và cơn giận về 0%, để mèo nghỉ 4–5 giây. Chạm nhẹ để đánh thức.

![Ragdoll trên đệm hồng, Xiêm trên nền xanh và Bengal trên nền đất nung](docs/bo-suu-tap.webp)

Bạn có thể đặt tên cho từng bé, đổi bối cảnh hoặc bật chế độ thư giãn toàn màn hình. Tên, tâm trạng, độ thân thiết và thành tựu được lưu trong trình duyệt bằng `localStorage`. Đổi trình duyệt, tên miền hoặc cổng sẽ dùng vùng lưu khác.

Bản trên Vercel dùng **Vercel Web Analytics** để thống kê lượt truy cập. Game không gửi tên mèo hay tiến trình chơi vào Analytics.

## Chạy trên máy

Cài **Node.js 22 hoặc 24** và Git. Kho đã có sẵn mô hình, ảnh và âm thanh nên bạn không cần cài Blender để chơi.

```sh
git clone https://github.com/lazyboytql/petting-simulator.git
cd petting-simulator
npm ci
npm run dev
```

Mở [Góc mèo 3D](http://localhost:3000/) hoặc [chế độ 2D](http://localhost:3000/?mode=2d) trong trình duyệt.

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

Mã nguồn theo [giấy phép MIT](LICENSE). Các bản ghi tiếng mèo có giấy phép Creative Commons riêng. Xem [nguồn âm thanh và điều kiện sử dụng](public/audio/README.md).

