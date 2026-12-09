import type { PartialMessages } from "../en";

export const zh: PartialMessages = {
  app: { tagline: "认识宰夫拉的人们", sample: "示例", sampleNote: "演示用示例数据", loading: "加载中…", error: "出错了。", errorHelp: "请检查网络后重试。", retry: "重试", back: "返回", cancel: "取消", save: "保存", aed: "{amount} 迪拉姆", cashNote: "请直接以现金付款给商家。本应用从不收钱。", prepareCash: "请准备 {amount} 迪拉姆现金。", signInToContinue: "请登录后继续", notFound: "找不到此页面。", goHome: "回到首页" },
  tabs: { home: "首页", map: "地图", chat: "聊天", bookings: "订单", me: "我的" },
  welcome: { title: "选择语言", subtitle: "可随时在顶部栏更改。" },
  home: { hello: "欢迎来到宰夫拉", findOnMap: "地图", findOnMapHint: "附近的地点、商店和农场", familyShops: "家庭小店", familyShopsHint: "椰枣、手工艺品和自制产品", requestGuide: "预约向导", requestGuideHint: "会说您语言的本地向导", talk: "交谈", talkHint: "实时翻译聊天", sos: "紧急求助", comingSoon: "即将推出", becomeProvider: "您住在宰夫拉吗？分享您的手艺或出售产品。", becomeProviderCta: "以本地人身份加入", help: "求助", helpHint: "用车、送餐、导游或其他", explore: "探索", exploreHint: "地图上的地点、商店、清真寺和服务" },
  roles: { title: "您想做什么？", hint: "可选择一个或多个。", visitor: "游览探索", family: "出售家庭产品", guide: "做向导", photographer: "拍照", storyteller: "讲故事", delivery: "送货", host: "提供体验", kitchen: "家庭厨房", craft: "出售手工艺品", rental: "出租装备" },
  auth: { signUp: "创建账户", signIn: "登录", signOut: "退出登录", name: "您的名字", phone: "手机号码", phoneHint: "例如：050 123 4567", pin: "PIN 码（4–6 位数字）", pinHint: "用于登录，请勿告诉他人。", haveAccount: "已有账户？", noAccount: "第一次来？", wrongPin: "号码或 PIN 码不正确。", phoneTaken: "此号码已注册，请直接登录。", invalid: "请检查标红的字段。", nameRequired: "请填写名字。", phoneInvalid: "请填写有效的手机号码。", pinInvalid: "PIN 码须为 4–6 位数字。", rolesRequired: "请至少选择一项。" },
  map: { title: "宰夫拉地图", list: "列表", directions: "路线", openGoogle: "谷歌地图", openApple: "苹果地图", empty: "暂无地点。", open: "打开", kmAway: "距离 {km} 公里" },
  kinds: { shop: "家庭小店", farm: "农场", heritage: "文化遗址", kitchen: "家庭厨房", stall: "市集摊位", market: "市集" },
  place: { story: "我们的故事", products: "商品", hours: "营业时间", add: "添加", remove: "移除", list: "您的订单", listEmpty: "添加商品开始下单。", total: "合计", note: "给店家的留言（营地名称、时间…）", usePin: "发送我的位置", pinSaved: "已添加位置", pinFailed: "无法获取位置，请写在留言中。", sendOrder: "提交订单", orderSent: "订单已发送，店家很快会接单。", message: "发消息", qr: "二维码", follow: "关注", following: "已关注", noProducts: "这里暂时没有可订购的商品。" },
  orders: { title: "预订与订单", mine: "我的订单", incoming: "我店铺的订单", empty: "暂无订单。", emptyHint: "在地图上找到家庭小店并下单。", status_new: "等待中", status_accepted: "已接单", status_declined: "已拒绝", status_done: "已完成", accept: "接单", decline: "拒绝", done: "标记完成", from: "来自 {name}", location: "地图位置", chat: "聊天" },
  chat: { title: "聊天", empty: "暂无聊天。", emptyHint: "打开店铺或向导页面，点“发消息”。", placeholder: "用您的语言输入…", send: "发送", original: "原文", translated: "译自{lang}", noTranslation: "暂时无法翻译，显示原文。", you: "您" },
  me: { title: "我的账户", language: "语言", roles: "我的身份", guest: "您正以访客身份浏览。" },
  sos: { title: "紧急求助", hint: "发生了什么？点击查看应拨打的号码。", callNow: "拨打 {n}", say: "你可以说", yourLocation: "你的位置（读给对方听）", showLocation: "显示我的位置", locationFailed: "无法获取位置。请说出最近的城镇或地标。", source: "号码来自阿联酋政府门户网站 (u.ae)。", back: "发生了其他情况", hurt: "有人受伤或病重", fireCase: "火灾或烟雾", crime: "犯罪、打架或危险", accident: "车祸", lost: "在沙漠中迷路或被困", sea: "海上或海滩遇险", power: "停电或触电危险", abuse: "针对妇女或儿童的暴力", report: "向警方报告（不紧急）", say_hurt: "我需要救护车。", say_fireCase: "这里着火了。", say_crime: "我需要警察。", say_accident: "发生了车祸。", say_lost: "我在沙漠中迷路了，需要救援。", say_sea: "有人在海上遇险。", say_power: "停电了或有触电危险。", say_abuse: "我要举报暴力。", say_report: "我要向警方报告一件事。", police: "警察", ambulance: "救护车", fire: "民防（火警）" },
  install: { button: "安装应用", iosSteps: "在 iPhone 或 iPad 上：用 Safari 打开此页，点“共享”，再点“添加到主屏幕”。", otherSteps: "打开浏览器菜单，选择“安装应用”或“添加到主屏幕”。在 Mac 的 Safari 中：“文件”，再选“添加到程序坞”。" },
};
