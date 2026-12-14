export function toTitleCase(name: string) {
  return name
    .toLowerCase()
    .replace(/(^|[\s'-])([a-z])/g, (_match, separator: string, letter: string) => {
      return `${separator}${letter.toUpperCase()}`
    })
}
