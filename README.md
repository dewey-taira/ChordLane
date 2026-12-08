# ChordLane

**Ableton Live のアレンジメント再生に合わせて、譜面のようなコード表を表示する Max for Live デバイス**
A Max for Live device that shows a score-style chord chart in sync with Ableton Live's Arrangement playback.

- パート（Intro / A / Chorus …）ごとに1行、1行8小節で曲の構成を縦に一覧表示
- 今鳴っているコードを黄色でハイライトし、小節内の拍の進みも表示
- 再生位置に合わせて自動で縦スクロール。右端のスクロールバー・マウスホイールで先やさかのぼりも確認可能
- 1小節に複数コード、2/4 などの変拍子小節、パートの繰り返し（x2 など）に対応
- 曲の頭は **アレンジメントのロケーター名** から自動で取得（ロケーターを動かせば表示も追従）
- デバイス欄の表示に加えて、クリックで開く **サイズ可変の別ウインドウ** でも表示
- 音は素通し（オーディオエフェクトとして挿しても音は変わりません）

---

## 必要なもの / Requirements

- Ableton Live 11 / 12 **Suite**（または Standard + Max for Live）
  - 動作確認：Live 12.4.5 / macOS
- コード表の変換に Python 3（標準ライブラリのみ）

## 導入 / Install

1. このリポジトリをダウンロード（Code → Download ZIP）または clone します。
2. `device/` フォルダの中身を、使う場所（例：Live プロジェクトのフォルダ）にまとめてコピーします。
   - `ChordLane.amxd` … デバイス本体
   - `chordlane.js` … 描画と同期の処理（**amxd と同じフォルダに置く**）
   - `chordlane-data.json` … コード表データ（**amxd と同じフォルダに置く**）
3. `ChordLane.amxd` を Live のトラック（曲のオーディオがあるトラックなど）にドラッグします。
4. アレンジメントで、各曲の1拍目に **曲名で始まる名前のロケーター** を置きます（例：`Song One` / `Song One 120 BPM`）。
5. 再生すると、デバイス欄のコード表が再生位置に追従します。

## コード表の書き方 / Chart format

テキストで書いて `tools/chart2json.py` で JSON に変換します。

```text
song: Song One          # 曲の始まり
bpm: 120                # 見出しに表示（表示のみ）
locator: Song One       # この文字で始まるロケーターを曲頭にする（省略時は曲名）
# start: 33.1.1         # ロケーターを使わない場合の固定位置（1.1.1 から 4/4 と仮定）
# start_beat: 128       #   または 1.1.1 からの四分音符数

[Intro] x2              # パート名。x2 = 2回繰り返し
Am | F | C | G          # 小節は | で区切る

[Chorus]
F | G | Em Am | Dm G    # 1小節に複数のコード → 均等に割り当て
Am F@3 E7@4 | %         # @拍 で位置指定（1始まり、小数可）。% は前の小節の繰り返し
2/4: E7                 # 4拍以外の小節は「拍数/4:」を前に付ける
```

- `#` で始まる行と、` #`（スペース + #）以降はコメントです。
- `@拍` を使う小節では、最初のコードだけ `@` を省略できます（1拍目扱い）。

変換：

```sh
python3 tools/chart2json.py examples/demo.chart -o device/chordlane-data.json
```

複数ファイルをまとめて1つの JSON にもできます：`python3 tools/chart2json.py a.chart b.chart -o chordlane-data.json`

## 使い方 / Usage

| 操作 | 内容 |
| --- | --- |
| 再生 | 今のパートの行が上から2行目に来るよう自動スクロール |
| スクロールバー / ホイール | 構成を手で送る。再生中は手を離して4秒後に自動追従へ戻る |
| デバイス欄をクリック | 別ウインドウ（Chords）を開く。ウインドウはサイズ変更でき、表示も追従して拡大 |
| データ更新 | `chordlane-data.json` を書き換えたら、再生を始めた時点で読み直し |

## ファイル構成 / Repository layout

```text
device/ChordLane.amxd        Max for Live デバイス（Audio Effect）
device/chordlane.js          表示・同期の処理（jsui）
device/chordlane-data.json   コード表データ（サンプル）
tools/chart2json.py          テキストのコード表 → JSON 変換
tools/build_amxd.py          ChordLane.amxd の生成スクリプト
examples/demo.chart          サンプルのコード表
```

## 制限 / Notes

- 再生位置は Live の `current_song_time` を読み、更新の合間を補完しています。
- `start:`（小節.拍.16分）は 1.1.1 からずっと 4/4 と仮定して計算します。途中に拍子変更があるセットではロケーターか `start_beat:` を使ってください。
- 表示フォントは macOS の「ヒラギノ角ゴシック」を指定しています。ほかの環境では Max の既定フォントで表示されます。
- デバイスは凍結（Freeze）していません。`chordlane.js` と `chordlane-data.json` は必ず `ChordLane.amxd` と同じフォルダに置いてください。

## English quick start

1. Copy `device/ChordLane.amxd`, `device/chordlane.js` and your `chordlane-data.json` into the same folder.
2. Drop `ChordLane.amxd` on a track (audio passes through unchanged).
3. Add an Arrangement locator at each song's first downbeat whose name starts with the song name.
4. Write charts in the text format above and convert them with `python3 tools/chart2json.py my.chart -o chordlane-data.json`.
5. Press play — the chart scrolls with the song and highlights the chord that is sounding. Click the device to open a resizable window.

## License

MIT — see [LICENSE](LICENSE).
