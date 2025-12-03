 修復後的完整邏輯

  現在所有四種動作的 Limit/Stop 訂單都會正確觸發:

  Limit Orders (限價單)

| 訂單類型    | 觸發條件     | 說明       |
| ----------- | ------------ | ---------- |
| Limit BUY   | low ≤ limit  | 買入開多倉 |
| Limit COVER | low ≤ limit  | 買入平空倉 |
| Limit SELL  | high ≥ limit | 賣出平多倉 |
| Limit SHORT | high ≥ limit | 賣出開空倉 |

  Stop Orders (止損單)

| 訂單類型   | 觸發條件    | 說明               |
| ---------- | ----------- | ------------------ |
| Stop BUY   | high ≥ stop | 向上突破買入       |
| Stop COVER | high ≥ stop | 空頭止損(買入平倉) |
| Stop SELL  | low ≤ stop  | 多頭止損(賣出平倉) |
| Stop SHORT | low ≤ stop  | 向下突破做空       |