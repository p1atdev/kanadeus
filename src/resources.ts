// These two resources are embedded once so Studio.html works over file://.
export const {
  starter,
  lesson,
}: { starter: Record<string, string>; lesson: { poster: string; film: string } } = JSON.parse(
  document.getElementById('resources').textContent
)
