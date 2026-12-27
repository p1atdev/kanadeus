declare module '*/players.json' {
  const players: Record<'web' | 'playback' | 'review' | 'page' | 'playbackPage' | 'license', string>
  export default players
}
declare module '*.txt' {
  const text: string
  export default text
}
declare module '*.html' {
  const html: string
  export default html
}
declare module '*/agent-tools.json' {
  const tools: Record<string, string>
  export default tools
}
