export type VoiceLocale = "en-IN" | "kn-IN";

export type VoiceProduct = {
  id: string;
  name: string;
  aliases: string[];
  unit: string;
  retail_price: string | number;
  available: number;
};

export type CustomerVoiceCommand =
  | { type: "add"; items: Array<{ productId: string; quantity: number }> }
  | { type: "show_cart" }
  | { type: "remove"; productId: string }
  | { type: "clear_cart" }
  | { type: "clarify"; reason: "product" | "command" };

export type CustomerVoiceResult = {
  cart: Record<string, number>;
  response: string;
  changed: boolean;
};

const numberWords: Record<string, number> = {
  zero: 0, one: 1, a: 1, an: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  ಶೂನ್ಯ: 0,
  ಒಂದು: 1, ಎರಡು: 2, ಮೂರು: 3, ನಾಲ್ಕು: 4, ಐದು: 5, ಆರು: 6, ಏಳು: 7, ಎಂಟು: 8, ಒಂಬತ್ತು: 9, ಹತ್ತು: 10,
};

const normalize = (value: string) => value.toLocaleLowerCase().normalize("NFKC")
  .replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();

function containsPhrase(text: string, phrases: string[]) {
  return phrases.some((phrase) => ` ${text} `.includes(` ${normalize(phrase)} `));
}

function findProductMatches(text: string, products: VoiceProduct[]) {
  const words = text.split(" ").filter(Boolean);
  const matches: Array<{ product: VoiceProduct; start: number; quantity: number }> = [];

  for (const product of products) {
    const aliases = [product.name, ...product.aliases]
      .map(normalize).filter(Boolean)
      .map((alias) => alias.split(" "))
      .sort((a, b) => b.length - a.length);
    let found: { start: number; length: number } | undefined;
    for (let start = 0; start < words.length && !found; start += 1) {
      for (const alias of aliases) {
        if (alias.every((word, offset) => words[start + offset] === word)) {
          found = { start, length: alias.length };
          break;
        }
      }
    }
    if (!found) continue;

    const priorWords = words.slice(Math.max(0, found.start - 4), found.start);
    const lastConnector = priorWords.findLastIndex((word) => ["and", "ಮತ್ತು"].includes(word));
    const preceding = priorWords.slice(lastConnector + 1).reverse();
    const quantityToken = preceding.find((word) => numberWords[word] !== undefined || /^\d+$/.test(word));
    const quantity = quantityToken === undefined ? 1
      : numberWords[quantityToken] !== undefined ? numberWords[quantityToken] : Number(quantityToken);
    matches.push({ product, start: found.start, quantity: Number.isFinite(quantity) ? quantity : 1 });
  }

  return matches.sort((a, b) => a.start - b.start);
}

export function parseCustomerVoiceCommand(text: string, products: VoiceProduct[]): CustomerVoiceCommand {
  const normalized = normalize(text);
  if (!normalized) return { type: "clarify", reason: "command" };

  if (containsPhrase(normalized, ["clear my cart", "clear cart", "empty my cart", "empty cart", "ನನ್ನ ಕಾರ್ಟ್ ಖಾಲಿ ಮಾಡಿ", "ಕಾರ್ಟ್ ಖಾಲಿ ಮಾಡಿ", "ಕಾರ್ಟ್ ಖಾಲಿಮಾಡಿ"])) {
    return { type: "clear_cart" };
  }
  if (containsPhrase(normalized, ["show my cart", "show cart", "view my cart", "view cart", "ನನ್ನ ಕಾರ್ಟ್ ತೋರಿಸಿ", "ಕಾರ್ಟ್ ತೋರಿಸಿ", "ನನ್ನ ಕಾರ್ಟ್ ತೋರಿಸು", "ಕಾರ್ಟ್ ತೋರಿಸು"])) {
    return { type: "show_cart" };
  }

  const productsFound = findProductMatches(normalized, products);
  const isRemove = containsPhrase(normalized, ["remove", "delete", "take off", "ತೆಗೆದುಹಾಕಿ", "ತೆಗೆದು ಹಾಕಿ", "ತೆಗೆದುಬಿಡಿ", "ತೆಗೆದು ಬಿಡಿ"]);
  if (isRemove) {
    const match = productsFound[0];
    return match ? { type: "remove", productId: match.product.id } : { type: "clarify", reason: "product" };
  }
  if (productsFound.length) {
    if (productsFound.some(({ quantity }) => quantity < 1 || quantity > 99)) return { type: "clarify", reason: "command" };
    const uniqueItems = new Map<string, number>();
    for (const match of productsFound) uniqueItems.set(match.product.id, (uniqueItems.get(match.product.id) ?? 0) + match.quantity);
    return { type: "add", items: [...uniqueItems].map(([productId, quantity]) => ({ productId, quantity: Math.min(99, quantity) })) };
  }

  return { type: "clarify", reason: "product" };
}

function productLabel(product: VoiceProduct, locale: VoiceLocale) {
  if (locale === "kn-IN") return product.aliases.find((alias) => /[\u0C80-\u0CFF]/u.test(alias)) ?? product.name;
  return product.name;
}

function unitLabel(unit: string, locale: VoiceLocale, quantity = 1) {
  const normalizedUnit = unit.toLocaleLowerCase();
  if (locale === "kn-IN") {
    const kannadaUnits: Record<string, string> = { packet: "ಪ್ಯಾಕೆಟ್", kg: "ಕೆಜಿ", litre: "ಲೀಟರ್", piece: "ನಗ", jar: "ಜಾರ್" };
    return kannadaUnits[normalizedUnit] ?? unit;
  }
  if (quantity === 1 || normalizedUnit === "kg") return unit;
  return ({ packet: "packets", litre: "litres", piece: "pieces", jar: "jars" } as Record<string, string>)[normalizedUnit] ?? unit;
}

function money(value: number) {
  return `₹${value.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

function cartSummary(cart: Record<string, number>, products: VoiceProduct[]) {
  const entries = products.filter((product) => cart[product.id] > 0);
  if (!entries.length) return { lines: [], total: 0 };
  const lines = entries.map((product) => {
    const quantity = cart[product.id];
    const lineTotal = Number(product.retail_price) * quantity;
    return { product, quantity, lineTotal };
  });
  return { lines, total: lines.reduce((sum, line) => sum + line.lineTotal, 0) };
}

export function applyCustomerVoiceCommand(
  command: CustomerVoiceCommand,
  currentCart: Record<string, number>,
  products: VoiceProduct[],
  locale: VoiceLocale,
): CustomerVoiceResult {
  const next = { ...currentCart };
  const byId = new Map(products.map((product) => [product.id, product]));

  if (command.type === "add") {
    const additions = command.items.map((item) => ({ ...item, product: byId.get(item.productId) }));
    const invalid = additions.find(({ product, quantity }) => !product || quantity < 1 || (next[product.id] ?? 0) + quantity > product.available);
    if (invalid) {
      const product = invalid.product;
      const remaining = product ? Math.max(0, product.available - (next[product.id] ?? 0)) : 0;
      if (locale === "kn-IN") {
        return { cart: currentCart, response: product ? `${productLabel(product, locale)}ಗೆ ಇನ್ನೂ ${remaining} ${unitLabel(product.unit, locale)} ಮಾತ್ರ ಸೇರಿಸಬಹುದು. ಅಂಗಡಿಯಲ್ಲಿ ಒಟ್ಟು ${product.available} ಲಭ್ಯವಿದೆ.` : "ಆ ಉತ್ಪನ್ನವನ್ನು ಅಂಗಡಿಯ ಪಟ್ಟಿಯಲ್ಲಿ ಕಂಡುಹಿಡಿಯಲಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಇನ್ನೊಂದು ಹೆಸರನ್ನು ಪ್ರಯತ್ನಿಸಿ.", changed: false };
      }
      return { cart: currentCart, response: product ? `Only ${remaining} more ${unitLabel(product.unit, locale, remaining)} of ${product.name} can be added; ${product.available} are available in total.` : "I could not find that product in the store catalogue. Please try another name.", changed: false };
    }
    for (const item of additions) next[item.productId] = (next[item.productId] ?? 0) + item.quantity;
    const descriptions = additions.map(({ product, quantity }) => locale === "kn-IN"
      ? `${quantity} ${unitLabel(product!.unit, locale, quantity)} ${productLabel(product!, locale)}`
      : `${quantity} ${unitLabel(product!.unit, locale, quantity)} of ${product!.name}`);
    const response = locale === "kn-IN"
      ? `${descriptions.join(", ")} ನಿಮ್ಮ ಕಾರ್ಟ್‌ಗೆ ಸೇರಿಸಲಾಗಿದೆ.`
      : `Added ${descriptions.join(" and ")} to your cart.`;
    return { cart: next, response, changed: true };
  }

  if (command.type === "remove") {
    const product = byId.get(command.productId);
    if (!product) return { cart: currentCart, response: clarifyMessage(locale), changed: false };
    if (!next[product.id]) {
      return { cart: currentCart, response: locale === "kn-IN" ? `${productLabel(product, locale)} ನಿಮ್ಮ ಕಾರ್ಟ್‌ನಲ್ಲಿ ಇಲ್ಲ.` : `${product.name} is not in your cart.`, changed: false };
    }
    delete next[product.id];
    return { cart: next, response: locale === "kn-IN" ? `${productLabel(product, locale)} ಅನ್ನು ಕಾರ್ಟ್‌ನಿಂದ ತೆಗೆದುಹಾಕಲಾಗಿದೆ.` : `Removed ${product.name} from your cart.`, changed: true };
  }

  if (command.type === "clear_cart") {
    if (!Object.keys(next).length) return { cart: currentCart, response: locale === "kn-IN" ? "ನಿಮ್ಮ ಕಾರ್ಟ್ ಈಗಾಗಲೇ ಖಾಲಿಯಾಗಿದೆ." : "Your cart is already empty.", changed: false };
    return { cart: {}, response: locale === "kn-IN" ? "ನಿಮ್ಮ ಕಾರ್ಟ್ ಖಾಲಿ ಮಾಡಲಾಗಿದೆ." : "Your cart has been cleared.", changed: true };
  }

  if (command.type === "show_cart") {
    const summary = cartSummary(currentCart, products);
    if (!summary.lines.length) return { cart: currentCart, response: locale === "kn-IN" ? "ನಿಮ್ಮ ಕಾರ್ಟ್ ಖಾಲಿಯಾಗಿದೆ." : "Your cart is empty.", changed: false };
    const details = summary.lines.map(({ product, quantity, lineTotal }) => `${productLabel(product, locale)} — ${quantity} ${unitLabel(product.unit, locale, quantity)} · ${money(lineTotal)}`);
    const response = locale === "kn-IN"
      ? `ನಿಮ್ಮ ಕಾರ್ಟ್: ${details.join("; ")}. ಒಟ್ಟು ${money(summary.total)}.`
      : `Your cart: ${details.join("; ")}. Total ${money(summary.total)}.`;
    return { cart: currentCart, response, changed: false };
  }

  return { cart: currentCart, response: command.reason === "product" ? clarifyMessage(locale) : helpMessage(locale), changed: false };
}

function clarifyMessage(locale: VoiceLocale) {
  return locale === "kn-IN"
    ? "ಆ ಉತ್ಪನ್ನವನ್ನು ಅಂಗಡಿಯ ಪಟ್ಟಿಯಲ್ಲಿ ಕಂಡುಹಿಡಿಯಲಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಉತ್ಪನ್ನದ ಹೆಸರನ್ನು ಸ್ಪಷ್ಟವಾಗಿ ಹೇಳಿ."
    : "I could not identify that catalogue product. Please say its name clearly, such as milk, rice, bread or Parle-G.";
}

function helpMessage(locale: VoiceLocale) {
  return locale === "kn-IN"
    ? "ಉತ್ಪನ್ನ ಸೇರಿಸಲು, ಕಾರ್ಟ್ ನೋಡಲು, ಉತ್ಪನ್ನ ತೆಗೆದುಹಾಕಲು ಅಥವಾ ಕಾರ್ಟ್ ಖಾಲಿ ಮಾಡಲು ಕೇಳಿ."
    : "You can add a product, show your cart, remove a product, or clear your cart.";
}
