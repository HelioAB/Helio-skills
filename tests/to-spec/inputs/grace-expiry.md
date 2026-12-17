优化 evaluateQuota 的软超额缓冲。limit=100、used=101、firstExceededAt=1000 时，now=901000 仍获放行。src/quota/evaluator.mjs 的期限比较包含等号，线上是否由时钟偏移放大尚无证据。改为到期瞬间即拒绝，保留此前最多 5% 的默认缓冲、15 分钟默认时长和未超额放行。拒绝整体缩短一分钟，会误伤最后一分钟的合法请求。
