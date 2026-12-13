// 统编版 语文三年级上册 · 第一单元 · 第 2 课《花的学校》
// 作者：泰戈尔（印度），译者：郑振铎（课本第 5–6 页）

export const lesson2 = {
  id: 'g3s1-l2',
  unitId: 'unit-1',
  unitNumber: '第一单元',
  unitTheme: '美丽的校园',
  lessonNumber: '2',
  lessonType: '精读课文',
  title: '花的学校',
  titleEn: 'The Flower School',
  author: '泰戈尔（印度）',
  authorNoteZh: '本文作者是印度的泰戈尔，译者郑振铎，选作课文时有改动。',
  authorNoteEn: 'By Rabindranath Tagore (India), translated by Zheng Zhenduo.',
  unitGoalZh: '阅读时，关注有新鲜感的词语和句子，感受奇妙的想象。',
  unitGoalEn: 'Notice imaginative personification and fresh poetic phrasing as you read.',

  heroImage: './images/lesson2_cover.jpg',
  coverSummaryZh: '雨一来，花孩子们便放假了——在绿草上跳舞、狂欢！',
  coverSummaryEn: 'When the June shower falls, flower children rush out to dance on the grass.',

  // Complex-word pinyin ONLY (matching textbook pp. 5–6 markings)
  complexPinyinMap: {
    荒: 'huāng',
    笛: 'dí',
    罚: 'fá',
    假: 'jià',
    簌: 'sù',
    裳: 'shang',
  },

  // Stage 1: 5 New Characters (课本第 6 页 识字表)
  newCharacters: [
    {
      id: 'l2-nc-huang',
      char: '荒',
      pinyin: 'huāng',
      word: '荒野',
      wordPinyin: 'huāng yě',
      audioKey: './audio/l2/nc_huang.mp3',
      meaningZh: '草木茂盛、很少有人居住的野外空地。',
      meaningEn: 'Wild open meadow / wilderness.',
      snippet: '湿润的东风走过荒野，在竹林中吹着风笛。',
      relatedWords: [
        { text: '荒野', pinyin: 'huāng yě', audioKey: './audio/l2/g_huangye.mp3', fromText: true },
        { text: '荒地', pinyin: 'huāng dì', audioKey: './audio/l2/zc_huangdi.mp3' },
        { text: '荒凉', pinyin: 'huāng liáng', audioKey: './audio/l2/zc_huangliang.mp3' },
      ],
    },
    {
      id: 'l2-nc-di',
      char: '笛',
      pinyin: 'dí',
      word: '风笛',
      wordPinyin: 'fēng dí',
      audioKey: './audio/l2/nc_di.mp3',
      meaningZh: '用竹子或管子制成的吹奏乐器，声音清脆悠扬。',
      meaningEn: 'Flute / bagpipe (风笛).',
      snippet: '湿润的东风走过荒野，在竹林中吹着风笛。',
      relatedWords: [
        { text: '风笛', pinyin: 'fēng dí', audioKey: './audio/l2/g_fengdi.mp3', fromText: true },
        { text: '竹笛', pinyin: 'zhú dí', audioKey: './audio/l2/zc_zhudi.mp3' },
        { text: '笛声', pinyin: 'dí shēng', audioKey: './audio/l2/zc_disheng.mp3' },
      ],
    },
    {
      id: 'l2-nc-fa',
      char: '罚',
      pinyin: 'fá',
      word: '罚站',
      wordPinyin: 'fá zhàn',
      audioKey: './audio/l2/nc_fa.mp3',
      meaningZh: '犯错或不守规矩时受到的处分。',
      meaningEn: 'To punish or discipline.',
      snippet: '如果他们想在放学以前出来游戏，他们的老师是要罚他们的。',
      relatedWords: [
        { text: '罚站', pinyin: 'fá zhàn', audioKey: './audio/l2/zc_fazhan.mp3' },
        { text: '惩罚', pinyin: 'chéng fá', audioKey: './audio/l2/zc_chengfa.mp3' },
        { text: '赏罚', pinyin: 'shǎng fá', audioKey: './audio/l2/zc_shangfa.mp3' },
      ],
    },
    {
      id: 'l2-nc-jia',
      char: '假',
      pinyin: 'jià',
      word: '放假',
      wordPinyin: 'fàng jià',
      audioKey: './audio/l2/nc_jia.mp3',
      meaningZh: '多音字：读 jià 指休息的假期（放假、暑假）；读 jiǎ 指不真实（真假）。',
      meaningEn: 'Holiday / vacation (jià); also "fake" when read jiǎ.',
      snippet: '雨一来，他们便放假了。',
      relatedWords: [
        { text: '放假', pinyin: 'fàng jià', audioKey: './audio/l2/g_fangjia.mp3', fromText: true },
        { text: '假期', pinyin: 'jià qī', audioKey: './audio/l2/zc_jiaqi.mp3' },
        { text: '暑假', pinyin: 'shǔ jià', audioKey: './audio/l2/zc_shujia.mp3' },
      ],
    },
    {
      id: 'l2-nc-shang',
      char: '裳',
      pinyin: 'shang',
      word: '衣裳',
      wordPinyin: 'yī shang',
      audioKey: './audio/l2/nc_shang.mp3',
      meaningZh: '衣服的雅称，在“衣裳”一词中读轻声 shang。',
      meaningEn: 'Clothes / garments (light tone in 衣裳).',
      snippet: '这时，花孩子们便穿了紫的、黄的、白的衣裳，冲了出来。',
      relatedWords: [
        { text: '衣裳', pinyin: 'yī shang', audioKey: './audio/l2/g_yishang.mp3', fromText: true },
        { text: '霓裳', pinyin: 'ní cháng', audioKey: './audio/l2/zc_nichang.mp3' },
      ],
    },
  ],

  cultureBadgeZh: '资料袋 · 认识大诗人泰戈尔',
  cultureTitleZh: '点一点，了解这首散文诗背后的故事',
  cultureImage: './images/lesson2_cover.jpg',
  culturalCards: [
    {
      id: 'tagore',
      name: '泰戈尔',
      pinyin: 'Tài gē ěr',
      en: 'Rabindranath Tagore',
      highlight: '1913 年诺贝尔文学奖',
      accent: '#2b6751',
      audioKey: './audio/l2/cul_tagore.mp3',
      descZh: '印度享誉世界的伟大诗人、作家，也是亚洲第一位获得诺贝尔文学奖的作家。他一生写过五十多部诗集。',
      descEn: 'Beloved Indian poet and the first Asian Nobel Laureate in Literature (1913).',
    },
    {
      id: 'xinyueji',
      name: '《新月集》',
      pinyin: 'Xīn yuè jí',
      en: 'The Crescent Moon',
      highlight: '童心散文诗集',
      accent: '#b87a1e',
      audioKey: './audio/l2/cul_xinyue.mp3',
      descZh: '《花的学校》选自泰戈尔著名的散文诗集《新月集》，书里用孩子天真浪漫的眼光看云朵、浪花和花朵，充满爱与想象。',
      descEn: 'From Tagore’s collection The Crescent Moon, celebrating a child’s wonder at nature and love for mother.',
    },
  ],

  // Stage 2: Exact Textbook Text (课本第 5 页, grouped into 3 calm poetic sections)
  paragraphs: [
    {
      id: 'p1',
      sceneTitle: '第一部分 · 阵雨落下，花朵狂欢',
      sceneEn: 'Part 1 · Rain Falls & Flowers Dance',
      sentences: [
        {
          id: 's1',
          audioKey: './audio/l2/s1.mp3',
          text: '当雷云在天上轰响，六月的阵雨落下的时候，湿润的东风走过荒野，在竹林中吹着风笛。',
          spotlightId: 'l2-spot-wind',
        },
        {
          id: 's2',
          audioKey: './audio/l2/s2.mp3',
          text: '于是，一群一群的花从无人知道的地方突然跑出来，在绿草上跳舞，狂欢。',
          spotlightId: 'l2-spot-dance',
        },
      ],
    },
    {
      id: 'p2',
      sceneTitle: '第二部分 · 地下的学校放假啦',
      sceneEn: 'Part 2 · Underground School Holiday',
      sentences: [
        {
          id: 's3',
          audioKey: './audio/l2/s3.mp3',
          text: '妈妈，我真的觉得那些花朵是在地下的学校里上学。',
        },
        {
          id: 's4',
          audioKey: './audio/l2/s4.mp3',
          text: '他们关了门做功课。如果他们想在放学以前出来游戏，他们的老师是要罚他们的。',
        },
        {
          id: 's5',
          audioKey: './audio/l2/s5.mp3',
          text: '雨一来，他们便放假了。',
          spotlightId: 'l2-spot-holiday',
        },
        {
          id: 's6',
          audioKey: './audio/l2/s6.mp3',
          text: '树枝在林中互相碰触着，绿叶在狂风里簌簌地响，雷云拍着大手。这时，花孩子们便穿了紫的、黄的、白的衣裳，冲了出来。',
          spotlightId: 'l2-spot-rush',
        },
      ],
    },
    {
      id: 'p3',
      sceneTitle: '第三部分 · 急急忙忙回家找妈妈',
      sceneEn: 'Part 3 · Rushing Home to Mother',
      sentences: [
        {
          id: 's7',
          audioKey: './audio/l2/s7.mp3',
          text: '你可知道，妈妈，他们的家是在天上，在星星所住的地方。',
        },
        {
          id: 's8',
          audioKey: './audio/l2/s8.mp3',
          text: '你没有看见他们怎样地急着要到那儿去吗？你不知道他们为什么那样急急忙忙吗？',
        },
        {
          id: 's9',
          audioKey: './audio/l2/s9.mp3',
          text: '我自然能够猜得出他们是对谁扬起双臂来，他们也有他们的妈妈，就像我有我自己的妈妈一样。',
          spotlightId: 'l2-spot-mom',
        },
      ],
    },
  ],

  literarySpotlights: {
    'l2-spot-wind': {
      technique: '拟人 · 视听结合',
      titleZh: '东风会“走过荒野”，还会在竹林“吹风笛”！',
      analysisZh:
        '不说“刮大风了”，而是把东风写成一位潇洒的音乐家，一边漫步荒野，一边吹响清脆的竹林风笛，画面又生动又有音乐感。',
      analysisEn:
        'Instead of saying "it got windy," the east wind walks across the meadow playing bagpipes among the bamboo.',
      tipZh: '想象一下：风穿过竹叶时“沙沙”的声音，真的像在吹笛子呢！',
    },
    'l2-spot-dance': {
      technique: '拟人 · 充满活力',
      titleZh: '“一群一群”和“跳舞、狂欢”写出盛开的喜悦',
      analysisZh:
        '把阵雨后一下子盛开的野花想象成冲出教室的小朋友，“突然跑出来”“跳舞”“狂欢”把静态的花朵写得热闹非凡！',
      analysisEn:
        'Blooming wildflowers become joyful schoolkids bursting out to dance and celebrate on the green grass.',
      tipZh: '朗读窍门：读“突然跑出来，在绿草上跳舞，狂欢”时声音要轻快雀跃！',
    },
    'l2-spot-holiday': {
      technique: '奇思妙想 · 简短有力',
      titleZh: '一句话点亮整篇童心想象',
      analysisZh:
        '“雨一来，他们便放假了。”只有短短九个字，却把大自然里“下雨花开”的科学现象变成了最可爱的童话！',
      analysisEn:
        'Just nine characters turn rain-triggered blooming into a whimsical school holiday.',
      tipZh: '仿写小灵感：清风一吹，他们便……；蝴蝶一来，他们便……',
    },
    'l2-spot-rush': {
      technique: '拟人 · 动词“冲”',
      titleZh: '雷云“拍着大手”，花孩子“冲”了出来',
      analysisZh:
        '打雷变成了雷云开心地拍掌欢迎，一个“冲”字写出花孩子们迫不及待想见到蓝天和阳光的急切心情！',
      analysisEn:
        'Thunderclaps become clouds clapping hands, and "冲" (rush out) captures the flowers’ eager burst into bloom.',
      tipZh: '对比感受：把“冲了出来”换成“开了出来”，是不是就少了那股开心劲儿？',
    },
    'l2-spot-mom': {
      technique: '童心共鸣 · 温暖收尾',
      titleZh: '向着天空扬起双臂，是在拥抱妈妈！',
      analysisZh:
        '花朵向上仰望天空生长的样子，在孩子眼里原来是“扬起双臂找妈妈”。整首散文诗从奇幻想象落回到最温暖的母爱。',
      analysisEn:
        'Flowers reaching up toward the sky become children lifting their arms to hug their mother.',
      tipZh: '朗读窍门：最后一句语气要温柔、充满依恋和幸福感。',
    },
  },

  glossary: {
    雷云: { audioKey: './audio/l2/g_leiyun.mp3', pinyin: 'léi yún', zh: '能发出雷声、带来阵雨的厚云。', en: 'thundercloud' },
    轰响: { audioKey: './audio/l2/g_hongxiang.mp3', pinyin: 'hōng xiǎng', zh: '发出巨大而低沉的响声。', en: 'booming rumble' },
    湿润: { audioKey: './audio/l2/g_shirun.mp3', pinyin: 'shī rùn', zh: '土壤或空气潮湿而滋润。', en: 'moist and fresh' },
    荒野: { audioKey: './audio/l2/g_huangye.mp3', pinyin: 'huāng yě', zh: '草木茂盛、人烟稀少的野外。', en: 'wild meadow' },
    风笛: { audioKey: './audio/l2/g_fengdi.mp3', pinyin: 'fēng dí', zh: '一种能吹出悠扬声音的管乐器。', en: 'bagpipe / wind flute' },
    狂欢: { audioKey: './audio/l2/g_kuanghuan.mp3', pinyin: 'kuáng huān', zh: '尽情地欢乐、热热闹闹地玩耍。', en: 'joyful celebration' },
    功课: { audioKey: './audio/l2/g_gongke.mp3', pinyin: 'gōng kè', zh: '学生学习的课程和作业。', en: 'schoolwork / lessons' },
    放假: { audioKey: './audio/l2/g_fangjia.mp3', pinyin: 'fàng jià', zh: '学校或单位在规定日子里休息。', en: 'have a holiday' },
    碰触: { audioKey: './audio/l2/g_pengchu.mp3', pinyin: 'pèng chù', zh: '互相接触、轻轻碰撞。', en: 'touch / brush against' },
    簌簌: { audioKey: './audio/l2/g_susu.mp3', pinyin: 'sù sù', zh: '拟声词，形容风吹树叶发出的沙沙声。', en: 'rustling sound of leaves' },
    衣裳: { audioKey: './audio/l2/g_yishang.mp3', pinyin: 'yī shang', zh: '衣服（“裳”读轻声）。', en: 'clothes / garments' },
    急急忙忙: { audioKey: './audio/l2/g_jijimangmang.mp3', pinyin: 'jí jí máng máng', zh: '心里着急、行动匆忙的样子。', en: 'in a great hurry' },
    自然: { audioKey: './audio/l2/g_ziran.mp3', pinyin: 'zì rán', zh: '理所当然、不用多想就知道。', en: 'naturally / of course' },
    双臂: { audioKey: './audio/l2/g_shuangbi.mp3', pinyin: 'shuāng bì', zh: '两只手臂。', en: 'both arms' },
  },

  challenges: {
    wordMeanings: [
      {
        id: 'l2-wm-1',
        word: '荒野',
        pinyin: 'huāng yě',
        audioKey: './audio/l2/g_huangye.mp3',
        contextZh: '湿润的东风走过【荒野】，在竹林中吹着风笛。',
        options: [
          { id: 'a', text: '草木茂盛、很少有人居住的野外空地' },
          { id: 'b', text: '热闹拥挤的市中心大街' },
          { id: 'c', text: '一望无际的大海' },
        ],
        answer: 'a',
        feedbackZh: '答对了！“荒野”指还没有盖房子、长满野草野花的开阔野外。',
        feedbackEn: 'Correct! 荒野 means a wild, open meadow away from towns.',
      },
      {
        id: 'l2-wm-2',
        word: '狂欢',
        pinyin: 'kuáng huān',
        audioKey: './audio/l2/g_kuanghuan.mp3',
        contextZh: '一群一群的花突然跑出来，在绿草上跳舞，【狂欢】。',
        options: [
          { id: 'a', text: '悄悄地躲在角落里发呆' },
          { id: 'b', text: '尽情地欢乐、开开心心地庆祝玩耍' },
          { id: 'c', text: '非常生气地大喊大叫' },
        ],
        answer: 'b',
        feedbackZh: '太棒了！“狂欢”写出花朵放假后无拘无束、开心极了的模样！',
        feedbackEn: 'Spot on! 狂欢 means a wild, joyful celebration.',
      },
      {
        id: 'l2-wm-3',
        word: '簌簌',
        pinyin: 'sù sù',
        audioKey: './audio/l2/g_susu.mp3',
        contextZh: '绿叶在狂风里【簌簌】地响，雷云拍着大手。',
        options: [
          { id: 'a', text: '雷声轰隆隆震耳欲聋的声音' },
          { id: 'b', text: '小鸟清脆婉转的歌声' },
          { id: 'c', text: '风吹树叶发出的细碎沙沙声' },
        ],
        answer: 'c',
        feedbackZh: '很准！“簌簌”是特别有画面感的拟声词，形容风吹枝叶摇动发出的沙沙声。',
        feedbackEn: 'Right! 簌簌 is an onomatopoeia for leaves rustling in the wind.',
      },
      {
        id: 'l2-wm-4',
        word: '碰触',
        pinyin: 'pèng chù',
        audioKey: './audio/l2/g_pengchu.mp3',
        contextZh: '树枝在林中互相【碰触】着。',
        options: [
          { id: 'a', text: '互相接触、轻轻碰撞' },
          { id: 'b', text: '离得远远的、互不理睬' },
          { id: 'c', text: '被大风吹断掉在地上' },
        ],
        answer: 'a',
        feedbackZh: '答对了！风吹过树林，树枝摇晃着你碰碰我、我碰碰你，就像好朋友击掌一样！',
        feedbackEn: 'Correct! 碰触 means to brush against or gently bump into each other.',
      },
      {
        id: 'l2-wm-5',
        word: '衣裳',
        pinyin: 'yī shang',
        audioKey: './audio/l2/g_yishang.mp3',
        contextZh: '花孩子们便穿了紫的、黄的、白的【衣裳】，冲了出来。',
        options: [
          { id: 'a', text: '背在肩上的小书包' },
          { id: 'b', text: '衣服（课文里比喻花朵五颜六色的花瓣）' },
          { id: 'c', text: '戴在头上的草帽' },
        ],
        answer: 'b',
        feedbackZh: '答得真好！别忘了“裳”在这里读轻声 shang，指花孩子们彩色的花瓣衣服！',
        feedbackEn: 'Yes! 衣裳 means garments — here imagining colorful petals as dresses.',
      },
      {
        id: 'l2-wm-6',
        word: '自然',
        pinyin: 'zì rán',
        audioKey: './audio/l2/g_ziran.mp3',
        contextZh: '我【自然】能够猜得出他们是对谁扬起双臂来。',
        options: [
          { id: 'a', text: '大自然里的森林和河流' },
          { id: 'b', text: '理所当然、不用费力想就能明白' },
          { id: 'c', text: '完全猜不到答案' },
        ],
        answer: 'b',
        feedbackZh: '抓得非常准！这里的“自然”不是“大自然”，而是“当然、理所当然”的意思！',
        feedbackEn: 'Great catch! Here 自然 means "naturally / of course," not nature.',
      },
    ],

    collocations: [
      { id: 'l2-col-1', audioKey: './audio/l2/col_1.mp3', left: '湿润的', right: '东风' },
      { id: 'l2-col-2', audioKey: './audio/l2/col_2.mp3', left: '六月的', right: '阵雨' },
      { id: 'l2-col-3', audioKey: './audio/l2/col_3.mp3', left: '彩色的', right: '衣裳' },
      { id: 'l2-col-4', audioKey: './audio/l2/col_4.mp3', left: '吹着', right: '风笛' },
      { id: 'l2-col-5', audioKey: './audio/l2/col_5.mp3', left: '拍着', right: '大手' },
      { id: 'l2-col-6', audioKey: './audio/l2/col_6.mp3', left: '扬起', right: '双臂' },
    ],

    lookAlikes: [
      {
        id: 'l2-la-1',
        audioKey: './audio/l2/la_1.mp3',
        sentenceBefore: '湿润的东风走过',
        sentenceAfter: '野，吹起了风笛。',
        options: ['荒', '慌', '谎'],
        answer: '荒',
        explanationZh: '“荒”上面是草字头（艹），和草木荒野有关；“慌”是竖心旁（慌张）；“谎”是言字旁（说谎）。',
        explanationEn: '荒 (grass radical 艹) is wilderness; 慌 (heart 忄) is panicked; 谎 (speech 讠) is lie.',
      },
      {
        id: 'l2-la-2',
        audioKey: './audio/l2/la_2.mp3',
        sentenceBefore: '竹林里传来一阵清脆的风',
        sentenceAfter: '声。',
        options: ['苗', '笛', '油'],
        answer: '笛',
        explanationZh: '“笛”上面是竹字头（竹），因为笛子常用竹子做成；“苗”是草字头（禾苗）；“油”是三点水。',
        explanationEn: '笛 (bamboo top) is flute; 苗 (grass) is sprout; 油 (water) is oil.',
      },
      {
        id: 'l2-la-3',
        audioKey: './audio/l2/la_3.mp3',
        sentenceBefore: '花孩子们急急忙忙地向妈妈',
        sentenceAfter: '起双臂。',
        options: ['杨', '扬', '场'],
        answer: '扬',
        explanationZh: '“扬”是提手旁（扌），和用手高举有关（扬起、飘扬）；“杨”是杨树；“场”是操场。',
        explanationEn: '扬 (hand 扌) means lift/raise; 杨 is poplar; 场 is field.',
      },
      {
        id: 'l2-la-4',
        audioKey: './audio/l2/la_4.mp3',
        sentenceBefore: '花儿们在绿草地上尽情地跳',
        sentenceAfter: '、狂欢。',
        options: ['午', '无', '舞'],
        answer: '舞',
        explanationZh: '“舞”表示跳舞、舞蹈；“午”是中午；“无”是没有。',
        explanationEn: '舞 means dance; 午 means noon; 无 means none.',
      },
      {
        id: 'l2-la-5',
        audioKey: './audio/l2/la_5.mp3',
        sentenceBefore: '雨一来，花孩子们便放',
        sentenceAfter: '了！',
        options: ['假', '霞', '暇'],
        answer: '假',
        explanationZh: '“假”是单人旁（放假、假期）；“霞”是雨字头（晚霞）；“暇”是日字旁（空闲）。',
        explanationEn: '假 (放假) is holiday; 霞 is rosy clouds; 暇 is leisure.',
      },
    ],

    comprehension: [
      {
        id: 'l2-comp-1',
        questionZh: '作者为什么说“花朵是在地下的学校里上学”？',
        questionEn: 'Why does the speaker imagine flowers attending an underground school?',
        options: [
          { id: 'a', text: '因为真的有人在泥土下面盖了一所学校。' },
          { id: 'b', text: '下雨前花苞藏在泥土和草丛里还没盛开，就像小朋友关门做功课；下雨后一下子全开放了，就像放假冲出来玩一样！' },
          { id: 'c', text: '因为花朵怕晒太阳，讨厌出门。' },
        ],
        answer: 'b',
        feedbackZh: '太有想象力了！诗人用孩子的眼睛观察大自然，把花朵含苞待放到雨后盛开写成了“上学与放假”。',
        feedbackEn: 'Wonderful! Seeing buds before rain as "doing homework" and blooming as "holiday" captures pure childlike wonder.',
      },
      {
        id: 'l2-comp-2',
        questionZh: '“花孩子们便穿了紫的、黄的、白的衣裳，冲了出来。”这句话里哪个字最能看出花儿迫不及待的心情？',
        questionEn: 'Which verb best conveys the flowers’ eager excitement in this sentence?',
        options: [
          { id: 'a', text: '“穿”——写出衣服颜色多。' },
          { id: 'b', text: '“冲”——像放学铃响起时孩子们欢呼着奔出校门一样，充满喜悦和冲劲！' },
          { id: 'c', text: '“紫”——说明作者最喜欢紫色。' },
        ],
        answer: 'b',
        feedbackZh: '抓得太准了！一个“冲”字，把花朵瞬间绽放的生机与快乐写活了！',
        feedbackEn: 'Spot on! "冲" (burst/rush out) brings the blooming flowers vividly to life.',
      },
      {
        id: 'l2-comp-3',
        questionZh: '花孩子们急急忙忙地向天上“扬起双臂”，是想干什么呢？',
        questionEn: 'Why are the flower children lifting their arms eagerly toward the sky?',
        options: [
          { id: 'a', text: '想伸手摘天上的云朵吃。' },
          { id: 'b', text: '想拥抱自己在天上的妈妈，表达对妈妈浓浓的爱和思念。' },
          { id: 'c', text: '想在草地上做早操。' },
        ],
        answer: 'b',
        feedbackZh: '答对了！花朵迎着阳光雨露向上舒展，在孩子心里就是张开双臂奔向妈妈的怀抱，特别温暖动人。',
        feedbackEn: 'Exactly! Reaching toward the sky mirrors a child reaching joyfully for mother’s hug.',
      },
    ],
  },

  // Stage 4A: 13 Required Writing Characters (课本第 6 页 写字表)
  writingChars: [
    { char: '落', pinyin: 'luò', audioKey: './audio/l2/w_luo.mp3', radical: '艹', structure: '上下结构', word: '落下', dictationPrompt: '___ 下', en: 'to fall' },
    { char: '荒', pinyin: 'huāng', audioKey: './audio/l2/nc_huang.mp3', radical: '艹', structure: '上下结构', word: '荒野', dictationPrompt: '___ 野', en: 'wild / wasteland' },
    { char: '笛', pinyin: 'dí', audioKey: './audio/l2/nc_di.mp3', radical: '竹', structure: '上下结构', word: '风笛', dictationPrompt: '风 ___', en: 'flute' },
    { char: '舞', pinyin: 'wǔ', audioKey: './audio/l2/w_wu.mp3', radical: '夕', structure: '上下结构', word: '跳舞', dictationPrompt: '跳 ___', en: 'dance' },
    { char: '狂', pinyin: 'kuáng', audioKey: './audio/l2/w_kuang.mp3', radical: '犭', structure: '左右结构', word: '狂欢', dictationPrompt: '___ 欢', en: 'wild / joyful' },
    { char: '罚', pinyin: 'fá', audioKey: './audio/l2/nc_fa.mp3', radical: '罒', structure: '上下结构', word: '罚站', dictationPrompt: '___ 站', en: 'punish' },
    { char: '假', pinyin: 'jià', audioKey: './audio/l2/nc_jia.mp3', radical: '亻', structure: '左右结构', word: '放假', dictationPrompt: '放 ___', en: 'holiday' },
    { char: '互', pinyin: 'hù', audioKey: './audio/l2/w_hu.mp3', radical: '一', structure: '独体结构', word: '互相', dictationPrompt: '___ 相', en: 'mutual' },
    { char: '所', pinyin: 'suǒ', audioKey: './audio/l2/w_suo.mp3', radical: '户', structure: '左右结构', word: '所以', dictationPrompt: '___ 住', en: 'place / so' },
    { char: '够', pinyin: 'gòu', audioKey: './audio/l2/w_gou.mp3', radical: '夕', structure: '左右结构', word: '能够', dictationPrompt: '能 ___', en: 'enough / able' },
    { char: '猜', pinyin: 'cāi', audioKey: './audio/l2/w_cai.mp3', radical: '犭', structure: '左右结构', word: '猜出', dictationPrompt: '___ 出', en: 'guess' },
    { char: '扬', pinyin: 'yáng', audioKey: './audio/l2/w_yang.mp3', radical: '扌', structure: '左右结构', word: '扬起', dictationPrompt: '___ 起', en: 'raise / flutter' },
    { char: '臂', pinyin: 'bì', audioKey: './audio/l2/w_bi.mp3', radical: '月', structure: '上下结构', word: '双臂', dictationPrompt: '双 ___', en: 'arm' },
  ],

  // Stage 4B: Creative Mini-Writing Studio (课本第 6 页仿写)
  writingStudio: {
    tabTitleZh: '小练笔：大自然也会放假',
    promptTitleZh: '展开想象：如果大自然也有学校……',
    promptTitleEn: 'Mini-Writing Studio: Imagine Nature on Holiday',
    instructionZh:
      '模仿“雨一来，他们便放假了”，选一个自然精灵，用拟人的方法写几句充满想象力的小诗吧！',
    instructionEn:
      'Imitate Tagore’s "When rain comes, they have their holidays!" Pick a nature scene and personify it.',
    placeLabelZh: '1. 选一位大自然的小伙伴',
    timeLabelZh: '2. 选一个神奇的瞬间',
    places: ['花孩子们', '小草们', '云朵宝宝', '树叶们', '小水滴', '蝴蝶们'],
    times: ['清风一吹，他们便……', '蝴蝶一来，他们便……', '太阳一出，他们便……', '月亮一升起，他们便……'],
    boostChips: [
      '跳舞、狂欢',
      '穿上了彩色的衣裳',
      '吹着风笛',
      '互相碰触着',
      '拍着大手',
      '急急忙忙地',
      '扬起双臂',
      '冲了出来',
    ],
    sampleZh:
      '清风一吹，蒲公英孩子们便放假了！他们背着白色的小降落伞，互相碰触着告别，在蓝天里跳舞、狂欢。太阳拍着大手为他们鼓掌，他们急急忙忙地飞向远方，去寻找自己的新家！',
    sampleEn:
      'When the breeze blows, the dandelion children go on holiday! Carrying tiny white parachutes, they bump gently to say goodbye and dance across the blue sky while the sun claps its hands!',
  },
};
