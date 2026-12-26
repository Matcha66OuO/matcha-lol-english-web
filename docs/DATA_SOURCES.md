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
