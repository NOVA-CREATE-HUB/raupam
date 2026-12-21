/** The alphabet phones use for ordinary texts. Anything else makes each text hold far fewer characters. */
const BASIC = new Set('@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà')
const DOUBLE = new Set('^{}\\[~]|€')

export const SMS_MAX = 480

/** How many texts a message is charged as. */
export function countSms(message: string) {
  const characters = [...message]
  const basic = characters.every((c) => BASIC.has(c) || DOUBLE.has(c))
  const units = basic ? characters.reduce((sum, c) => sum + (DOUBLE.has(c) ? 2 : 1), 0) : message.length
  const single = basic ? 160 : 70
  const joined = basic ? 153 : 67
  const segments = units === 0 ? 0 : units <= single ? 1 : Math.ceil(units / joined)
  return { length: message.length, segments, basic, special: [...new Set(characters.filter((c) => !BASIC.has(c) && !DOUBLE.has(c)))] }
}
