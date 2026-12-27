# Remote Cutout

**Make a paper cover that shows just the remote buttons someone uses.** Choose the buttons together, cut out the openings and keep the familiar handset.

[**Open the editor**](https://cysita.github.io/remote-cutout/) · [**Download offline ZIP**](https://github.com/Cysita/remote-cutout/releases/download/v1.0.0/remote-cutout-offline.zip) · [简体中文](#简体中文) · [Sample A4 PDF](examples/remote-cutout-A4.pdf) · [Practice image](examples/practice.jpg) · [Mobile view](docs/mobile.png)

![The working editor with six openings marked on a busy remote on the left. The cover on the right leaves power, volume, channel and mute visible.](docs/editor.png)

## Try it offline

1. Extract the [offline ZIP](https://github.com/Cysita/remote-cutout/releases/download/v1.0.0/remote-cutout-offline.zip) and open the `remote-cutout` folder.
2. Open **`index.html`** in a modern browser. Keep the files together. No build, account or network connection is needed.
3. Tap **5** on the example, watch it appear through the cover, then try **Undo**. Choose **Print sheet** for a preview or **Download PDF** for a life-size pattern.

The example is a fictional 56 × 180 mm remote. To try the photo workflow, choose [`examples/practice.jpg`](examples/practice.jpg), an angled rendering of the same design. Check the four corners, enter **56** and **180**, then choose **Use photo**. Only the built-in example knows its buttons.

Some phone file viewers cannot run scripts or load neighboring files. Open the folder in a full browser, use a static server you control, or try the desktop version. To serve it on the same computer, run `python -m http.server 8000 --bind 127.0.0.1` in the extracted folder and visit [localhost](http://127.0.0.1:8000/).

## Make one for your remote

1. **Measure the flat face.** Measure the width and length of the rectangle you want to cover, in millimeters. Leave the signal window and any essential controls clear.
2. **Photograph it from above.** Put the remote on a plain, contrasting surface with a little room on all sides. Choose a JPEG, PNG or WebP file up to 20 MB and 40 megapixels. Keep the top pointing up.
3. **Match the corners.** The editor can suggest an outline on a clear background. Check all four points against the rectangle you measured. For rounded corners, follow the straight edges to where they would meet. Drag a point, or select it and tap the desired spot. Use **Full frame** only for an already tight crop.
4. **Choose the openings.** Tap a key to add an opening or drag across it to draw one. Drag inside an opening to move it and use its lower-right handle to resize. Try about 1 mm clearance on each side of the button. Add short labels if useful. The preview on the right updates as you work.
5. **Print the downloaded PDF.** Match A4 or US Letter, use **Actual size (100%)**, and turn off **Fit**. Measure both perpendicular rulers from the first tick to the last. Each should be **50 mm**. Screen zoom has no effect on the file.
6. **Test before attaching.** On a cutting surface, remove each shape marked ×, then cut around the outside. Lay the paper loosely on the remote and test every exposed button. Trim as needed before securing the sides with removable tape.

Paper hides controls visually. Buttons underneath can still be pressed. Use this for everyday entertainment remotes. Keep safety-critical controls unobstructed.

### If it doesn't fit

| What you see | What to check |
| --- | --- |
| One or both rulers measure incorrectly | Check the printer paper size and scaling. Reprint before changing the pattern. |
| Both rulers are correct but several keys are off | Verify the real measurements and use **Realign**. Take a straighter photo if necessary. Raised buttons, a curved case and lens distortion can still shift positions. |
| Just one key rubs | Select that cutout, adjust its center or size, and test again. |
| A cut or label blocks export | Keep 2 mm at the outside edges and 1 mm between the bounding rectangles of openings. Shorten or clear a crowded label. |

**Keyboard.** Use Tab to reach the cutout list, shape, size and **Center position** fields. With the left remote focused, arrows move the selected cutout 1 mm. Shift + arrow moves it 0.1 mm. Delete removes it. Ctrl/⌘ + Z undoes and Ctrl/⌘ + Shift + Z redoes. During calibration, focus a corner and use arrows to adjust by one working-image pixel, or Shift + arrow for ten.

## Limits and privacy

- The PDF dimensions have been checked in software. A physical print has yet to be tested. Measure both 50 mm rulers on your print before cutting.
- One portrait sheet, with a rounded rectangular cover. Face width is 20–110 mm. Length starts at 40 mm and prints up to 267 mm on A4 or 249.4 mm on Letter. The editor flags larger lengths without shrinking the pattern. Pick a shorter area on the remote if needed.
- Up to 48 rounded rectangles or ovals, at least 3 mm wide and tall. Labels are placed in free space around each opening. The PDF uses vector cuts and rulers with monochrome text rendered from local fonts. Text is not selectable. Check unfamiliar characters in the preview.
- Photo processing, perspective correction and PDF creation happen in the tab. No analytics, external libraries, uploads or saved projects. Reloading clears edits. Switching photos or applying a new alignment clears undo history. **Realign** keeps relative cutout positions, so check them again.
- The PDF contains your labels, dimensions and pattern, with no photo or original filename. Review any personal text before sharing.

<details>
<summary>How it works and how to test</summary>

The editor uses plain HTML, CSS and JavaScript. A local [edge estimator](src/edges.js) checks image borders and fits lines to the middle of each side. A [projective map](src/geometry.js) samples the photo into the measured rectangle. Openings stay in millimeters. One [drawing description](src/pattern.js) drives the preview and PDF, with 72 PDF points per 25.4 mm.

Run the dependency-free geometry and layout checks with Node.js 18 or newer.

```sh
node --test tests/geometry.test.js
```

The optional end-to-end test needs Python, Playwright with Chromium and PyMuPDF in a development environment.

```sh
python -m pip install playwright pymupdf
python -m playwright install chromium
python tests/browser.py
```

It opens the local file offline, exercises desktop and emulated touch input, tries bad inputs and canceled alignment, then reads back A4 and Letter downloads. It checks page size, the outline, a cutout and both rulers. On narrow screens it also drags a corner across the frame and a cutout over another, then returns each to its starting point. The mute opening must still be centered 28 mm from the left and 151 mm from the top in the exported example.

Pass `--capture` to save screenshots and PDFs under `tmp/`. These are digital checks. Verify your own printer with a physical ruler.

</details>

## 简体中文

[在线试用](https://cysita.github.io/remote-cutout/)，或[下载离线包](https://github.com/Cysita/remote-cutout/releases/download/v1.0.0/remote-cutout-offline.zip)，完整解压后双击 `index.html`。在右上角切换为 **中文**。可以先试左侧示例，或选取[练习图](examples/practice.jpg)，按 **宽 56 毫米、长 180 毫米** 练习四角对齐。

用自己的遥控器时，先量要覆盖的平面区域，再从正上方拍照。检查四个角，圆角按直边延长线的交点定位。轻点按键添加开孔，拖动调整，也能直接输入尺寸和中心位置。照片仅在本地处理，刷新会清空编辑。

本版已核对 PDF 尺寸，尚未实物试印。下载 PDF 后选择匹配的纸张，按 **实际大小（100%）** 打印，关闭适合页面。用尺量横竖两条标尺，均为 **50 毫米** 再剪。先剪掉带 × 的孔，再剪外框。先试套，确认按键能回弹、信号窗无遮挡。纸罩只能遮住按键，下面的按键仍可能被按到。

[手机对齐示意](docs/alignment-zh.png) · [A4 示例纸样](examples/remote-cutout-A4.pdf)

## Background

[Equip2Adapt](https://equip2adapt.com/blog/remote-controls/) illustrates the paper-cover idea. Related projects include [remote-practice](https://github.com/jazzkill20/remote-practice) for rehearsing remote use and [ha-remote-designer](https://github.com/tgermer/ha-remote-designer) for designing button labels. Remote Cutout builds a cut-through cover from your own measurements and photo. The example handset and practice image are original illustrations.

[MIT License](LICENSE) · Cysita · Includes the original handset illustration and practice image.
