import type Database from "better-sqlite3";
import { randomBytes } from "node:crypto";
import { hashPin } from "./pin";

// Invented demo data for the hackathon demo and tests. Every row is marked is_sample and shown as "Sample".
// For a real launch use SEED=real.
// Test accounts use SEED_PIN; outside production it defaults to 1234.
function seedPin(): string {
  if (process.env.SEED_PIN) return process.env.SEED_PIN;
  if (process.env.NODE_ENV !== "production") return "1234";
  return randomBytes(12).toString("hex"); // unusable unless SEED_PIN is set
}

type SamplePlace = {
  kind: string;
  name: string;
  story: string;
  lat: number;
  lng: number;
  hours: string;
  icon: string;
  owner?: string;
  products?: [string, number, string][];
};

// name, phone, roles, language
export const SAMPLE_PEOPLE: [string, string, string[], string][] = [
  ["Mohamed", "0500000001", ["visitor"], "ar"],
  ["Mohamed", "0500000002", ["family", "guide"], "ar"],
  ["Fatima", "0500000011", ["family"], "ar"],
  ["Mariam", "0500000012", ["craft"], "ar"],
  ["Saeed", "0500000013", ["family"], "ar"],
  ["Hamad", "0500000014", ["host", "guide"], "ar"],
  ["Aisha", "0500000015", ["kitchen"], "ar"],
  ["Anna", "0500000021", ["visitor"], "ru"],
  ["Ravi", "0500000022", ["visitor"], "hi"],
  ["Sarah", "0500000023", ["visitor"], "en"],
  ["Li Wei", "0500000024", ["visitor"], "zh"],
  ["Omar", "0500000025", ["visitor"], "ar"],
];

// Finished demo orders with reviews, so ratings and ranking can be shown: [place name, visitor phone, stars, text, lang]
const SAMPLE_REVIEWS: [string, string, number, string, string][] = [
  ["Mohamed's Family Dates", "0500000023", 5, "The freshest dates I have ever tasted. Mohamed even showed us the palm farm!", "en"],
  ["Mohamed's Family Dates", "0500000024", 5, "椰枣非常新鲜，包装也很漂亮。", "zh"],
  ["Mohamed's Family Dates", "0500000025", 5, "تمر ممتاز وتعامل راقٍ، والدبس طعمه مثل بيت جدتي.", "ar"],
  ["Mohamed's Family Dates", "0500000001", 4, "طلبت صندوق التمر باللوز، وصل في الموعد.", "ar"],
  ["Aisha's Home Kitchen", "0500000023", 5, "Best machboos in Liwa. Delivered hot to our desert camp.", "en"],
  ["Aisha's Home Kitchen", "0500000025", 5, "اللقيمات طازجة ولذيذة جدًا.", "ar"],
  ["Aisha's Home Kitchen", "0500000024", 4, "很好吃，分量很足。", "zh"],
  ["Sadu Weaving Stall", "0500000023", 5, "Beautiful handmade cushion. Mariam explained every pattern.", "en"],
  ["Sadu Weaving Stall", "0500000001", 4, "شغل يدوي جميل.", "ar"],
  ["Umm Khalid Home Products", "0500000024", 4, "香味很好闻。", "zh"],
  ["Hamad's Camel Milk", "0500000025", 3, "الحليب طيب لكن انتظرنا طويلًا.", "ar"],
];

const PLACES: SamplePlace[] = [
  { kind: "shop", owner: "0500000002", name: "Mohamed's Family Dates", icon: "🌴", lat: 23.1372, lng: 53.7802, hours: "4 PM – 10 PM",
    story: "نزرع النخيل في ليوا منذ ثلاثة أجيال. تمورنا من مزرعتنا مباشرة، ونجهّز الدبس في البيت.",
    products: [["Khalas dates 1 kg", 35, "🌴"], ["Date syrup (dibs) 500 ml", 25, "🍯"], ["Dates with almonds box", 45, "🎁"]] },
  { kind: "shop", owner: "0500000011", name: "Umm Khalid Home Products", icon: "🏺", lat: 23.1418, lng: 53.7889, hours: "9 AM – 9 PM",
    story: "أصنع البخور والعطور الشعبية في بيتي منذ عشرين سنة، وتساعدني بناتي في التغليف.",
    products: [["Oud incense 50 g", 60, "🪔"], ["Rose perfume oil", 40, "🌹"], ["Henna pack", 15, "🌿"]] },
  { kind: "stall", owner: "0500000012", name: "Sadu Weaving Stall", icon: "🧶", lat: 23.1389, lng: 53.7841, hours: "Festival days 4 PM – 11 PM",
    story: "السدو حرفة جدّتي. أنسج الوسائد والأحزمة بألوان الصحراء، وأعلّم البنات الصغيرات.",
    products: [["Sadu cushion cover", 120, "🧶"], ["Sadu key holder", 20, "🔑"], ["Talli bracelet", 30, "🪢"]] },
  { kind: "farm", owner: "0500000013", name: "Al Ghuwair Palm Farm", icon: "🌾", lat: 23.1012, lng: 53.7365, hours: "7 AM – 6 PM",
    story: "مزرعة عائلية فيها أكثر من خمسمئة نخلة. نستقبل الزوار لتذوّق التمر الطازج في موسم الرطب.",
    products: [["Fresh rutab 1 kg", 30, "🌴"], ["Farm honey 250 g", 70, "🍯"], ["Palm-leaf basket", 35, "🧺"]] },
  { kind: "kitchen", owner: "0500000015", name: "Aisha's Home Kitchen", icon: "🍲", lat: 23.1455, lng: 53.7931, hours: "12 PM – 9 PM",
    story: "أطبخ الأكلات الإماراتية كما علّمتني أمي: الهريس والمجبوس واللقيمات. التوصيل إلى المخيمات متاح.",
    products: [["Chicken machboos (2 people)", 55, "🍛"], ["Luqaimat box", 20, "🍩"], ["Harees bowl", 25, "🥣"]] },
  { kind: "shop", owner: "0500000014", name: "Hamad's Camel Milk", icon: "🐪", lat: 23.0754, lng: 53.8251, hours: "6 AM – 11 AM",
    story: "أربّي الإبل في ليوا. الحليب يُحلب صباح كل يوم، ونستقبل الزوار لرؤية الإبل.",
    products: [["Fresh camel milk 1 L", 18, "🥛"], ["Camel milk chocolate", 25, "🍫"]] },
  { kind: "heritage", name: "Mezaira'a Old Fort area", icon: "🏰", lat: 23.1431, lng: 53.7728, hours: "8 AM – 6 PM",
    story: "حصون ليوا القديمة كانت تحمي الواحات وآبار الماء. اسأل كبار السن عن قصص الحصن." },
  { kind: "market", name: "Liwa Date Festival grounds", icon: "🎪", lat: 23.1361, lng: 53.7785, hours: "July, during the festival",
    story: "مهرجان ليوا للرطب يجمع المزارعين كل صيف لعرض أفضل التمور والمنافسة على الجوائز." },
  { kind: "heritage", name: "Liwa Oasis viewpoint", icon: "🌅", lat: 23.1198, lng: 53.7553, hours: "Best at sunset",
    story: "من هنا ترى المزارع الخضراء بين الكثبان الذهبية. أجمل وقت للتصوير عند الغروب." },
  { kind: "stall", name: "Palm-weaving Corner", icon: "🧺", lat: 23.1402, lng: 53.7858, hours: "4 PM – 10 PM",
    story: "سيدات من مزيرعة يصنعن السلال والمراوح من خوص النخيل أمام الزوار.",
    products: [["Small khoos basket", 25, "🧺"], ["Palm fan", 15, "🪭"]] },
  { kind: "kitchen", name: "Tent Dinner by the Dunes", icon: "⛺", lat: 23.0565, lng: 53.9022, hours: "6 PM – 11 PM (book ahead)",
    story: "عشاء إماراتي في خيمة على الرمال، مع القهوة العربية والتمر وحكايات البادية.",
    products: [["Tent dinner per person", 90, "⛺"]] },
  { kind: "farm", name: "Hameem Vegetable Farm", icon: "🥒", lat: 23.0381, lng: 53.9998, hours: "7 AM – 5 PM",
    story: "نزرع الخضار في البيوت المحمية رغم حرارة الصحراء. يمكنك قطف الطماطم بنفسك.",
    products: [["Cucumbers 1 kg", 8, "🥒"], ["Tomatoes 1 kg", 10, "🍅"]] },
  { kind: "shop", name: "Liwa Coffee Roasters (family)", icon: "☕", lat: 23.1441, lng: 53.7812, hours: "3 PM – midnight",
    story: "نحمّص القهوة العربية بالهيل والزعفران على طريقة الأجداد.",
    products: [["Arabic coffee 250 g", 30, "☕"], ["Dallah set (small)", 85, "🫖"]] },
  { kind: "heritage", name: "Falcon gathering spot", icon: "🦅", lat: 23.0927, lng: 53.8622, hours: "Winter mornings",
    story: "يجتمع الصقّارون هنا في الشتاء. اطلب مرشدًا لتتعرّف على تدريب الصقور." },
  { kind: "stall", name: "Kids' Henna Stall", icon: "✋", lat: 23.1383, lng: 53.7871, hours: "Festival evenings",
    story: "رسم الحناء للأطفال والكبار بنقوش إماراتية تقليدية.",
    products: [["Henna design (one hand)", 20, "✋"]] },
];

export function seedDemo(db: Database.Database) {
  const pin = seedPin();
  const addUser = db.prepare(
    "INSERT INTO users (name, phone, pin_hash, lang, roles, approved, is_sample) VALUES (?, ?, ?, ?, ?, 1, 1)",
  );
  const addPlace = db.prepare(
    "INSERT INTO places (owner_id, kind, name, story, story_lang, lat, lng, hours, icon, is_sample) VALUES (?, ?, ?, ?, 'ar', ?, ?, ?, ?, 1)",
  );
  const addProduct = db.prepare("INSERT INTO products (place_id, name, price_aed, icon) VALUES (?, ?, ?, ?)");
  const ids = new Map<string, number>();
  db.transaction(() => {
    for (const [name, phone, roles, lang] of SAMPLE_PEOPLE) {
      const r = addUser.run(name, phone, hashPin(pin), lang, JSON.stringify(roles));
      ids.set(phone, Number(r.lastInsertRowid));
    }
    for (const p of PLACES) {
      const owner = p.owner ? (ids.get(p.owner) ?? null) : null;
      const r = addPlace.run(owner, p.kind, p.name, p.story, p.lat, p.lng, p.hours, p.icon);
      for (const [n, price, icon] of p.products ?? []) addProduct.run(r.lastInsertRowid, n, price, icon);
    }
    const addOrder = db.prepare("INSERT INTO orders (place_id, visitor_id, status, total_aed) VALUES (?, ?, 'done', ?)");
    const addReview = db.prepare(
      "INSERT INTO reviews (author_id, target_id, place_id, source, source_id, stars, text, lang) VALUES (?, ?, ?, 'order', ?, ?, ?, ?)",
    );
    for (const [placeName, phone, stars, text, lang] of SAMPLE_REVIEWS) {
      const place = db.prepare("SELECT id, owner_id FROM places WHERE name = ?").get(placeName) as { id: number; owner_id: number };
      const visitor = ids.get(phone)!;
      const order = addOrder.run(place.id, visitor, 50);
      addReview.run(visitor, place.owner_id, place.id, order.lastInsertRowid, stars, text, lang);
    }
  })();
}
