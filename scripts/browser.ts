// Each player is embedded in a single script tag and must work over file://.
export async function browserScript(entrypoint: string) {
  const { outputs } = await Bun.build({
    entrypoints: [entrypoint],
    target: 'browser',
    format: 'iife',
    minify: true,
  })
  if (outputs.length !== 1) throw Error('Expected a single script for ' + entrypoint)
  return outputs[0].text()
}
