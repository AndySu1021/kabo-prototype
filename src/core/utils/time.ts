export function relativeDeadline(deadline: Date, alwaysShowDaysAndHours = false): string {
  const diff = deadline.getTime() - Date.now()
  if (diff <= 0) return '已截止'
  const hours = Math.floor(diff / 3600000)
  if (hours < 24 && !alwaysShowDaysAndHours) return `還有 ${hours} 小時`
  const days = Math.floor(hours / 24)
  const remHours = hours % 24
  return remHours > 0 || alwaysShowDaysAndHours ? `還有 ${days} 天 ${remHours} 小時` : `還有 ${days} 天`
}

export function toLocalDateTime(date: Date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

export function formatDeadline(deadline: Date) {
  return deadline.toLocaleString('zh-TW', { dateStyle: 'medium', timeStyle: 'short' })
}
