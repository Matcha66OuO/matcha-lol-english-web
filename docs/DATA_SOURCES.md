# 資料來源

## `src/data/wordFrequency.json`

單字的常用程度（Zipf 值乘以 10 取整數），用來排定同一級單字的難易順序。
由 Python 套件 [wordfreq 3.1.1](https://github.com/rspeer/wordfreq)（Robyn Speer）匯出題庫內 4,881 個單字的英文數值，
未保留其他資料。含空格或連字號的詞最高計為 3.4，查無資料者以 2.0 計。

wordfreq 的程式碼採 Apache-2.0，資料採 CC BY-SA 4.0，因此這個檔案同樣以
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 釋出。
原始語料清單見該專案的 README。

## 長聽力錄音（V2.15）

`public/audio/listening/p34_30NNii.mp3`（10 組 30 個檔）由 `scripts/generate-long-audio.py` 以 [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M)（Apache-2.0）產生。腳本文字為自編。

入門題的錄音（`p2_30NN.mp3` 24 個、`p34_5000NN.mp3` 16 個，V2.18）用同一支腳本加 `--starter` 產生，語速較慢，文字為自編。以語音辨識（Whisper small.en）和原文核對過，還沒有人逐題聽過。V2.18 也重錄了 `p34_3008` 和 `p34_3010` 兩組，因為原本把 Ms. 念成字母。

V2.29 新增的錄音（`p2_3025` 到 `p2_3054`、`p34_500017` 到 `p34_500024`，加 `--starter`；`p2_6001` 到 `p2_6030`、`p34_600001` 到 `p34_600010`，加 `--bridge`，語速介於兩者之間）也是同一支腳本產生，文字為自編，用同樣的語音辨識核對過，還沒有人逐題聽過。

V2.41 新增的 104 段錄音（`p34_700051` 到 `p34_700154`）和下面 V2.36 的做法相同。

V2.36 新增的 130 段錄音（`p2_7001` 到 `p2_7080`、`p34_700001` 到 `p34_700050`，加 `--more`，語速照題目的牌位）也是同一支腳本產生，文字為自編，用語音辨識核對過，還沒有人逐題聽過。

`toeicStarter.json`、`toeicBridge.json`、`toeicMore.json` 和 `toeicMid.json` 的題目、例句與翻譯都是自編。看圖題的圖是裝置內建的表情符號，沒有放圖檔。
