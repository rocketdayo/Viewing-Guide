import { readFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import ExcelJS from 'exceljs';
import * as esbuild from 'esbuild';

const root = process.cwd();
const tmp = mkdtempSync(path.join(tmpdir(), 'sgfes-sheet-'));
const bundle = path.join(tmp, 'export.mjs');
const jsonPath = path.join(tmp, 'content.json');

const args = process.argv.slice(2);
const outArg = args.find((value) => value.endsWith('.xlsx'));
const liveIndex = args.indexOf('--live');
const liveUrl = liveIndex >= 0 ? args[liveIndex + 1] : '';
const liveSource = liveIndex >= 0;

await esbuild.build({
  entryPoints: [path.join(root, 'scripts', 'export-content.ts')],
  bundle: true,
  platform: 'node',
  format: 'esm',
  define: { 'import.meta.env': '{}' },
  outfile: bundle,
  logLevel: 'silent'
});

const savedArgv = process.argv;
process.argv = ['node', bundle, jsonPath];
await import(pathToFileURL(bundle).href);
process.argv = savedArgv;

const bundled = JSON.parse(readFileSync(jsonPath, 'utf8'));

async function fetchLive(url) {
  const base = /^https?:/.test(url) ? url : 'https://viewing-guide-new-version.pages.dev';
  const response = await fetch(base.replace(/\/+$/, '') + '/api/content');
  if (!response.ok) {
    throw new Error('サイトのデータを取得できませんでした: ' + response.status);
  }
  const parsed = await response.json();
  if (!parsed || !parsed.success || !parsed.data) {
    throw new Error('サイトのデータが空でした');
  }
  return parsed.data;
}

const data = liveSource ? await fetchLive(liveUrl) : bundled;
const dayOne = String(data.dates || '').match(/(\d{1,2}月\d{1,2}日\([^)]+\))/);
const dayTwo = String(data.dates || '').split('・')[1] || '';

const codeOf = (classNumber) => {
  const match = String(classNumber || '').match(/^([12])年([A-Z])組/i);
  return match ? match[1] + match[2].toUpperCase() : '';
};

const relOf = (value, base) => {
  const text = String(value || '').trim();
  if (!text) return '';
  return text.startsWith(base) ? text.slice(base.length) : text;
};

const yearOf = (text) => {
  const match = String(text || '').match(/(20\d{2})/);
  return match ? Number(match[1]) : '';
};

const settingsYear = String(data.festivalYear || yearOf(data.dates) || yearOf(data.festivalTitle) || '');
const settings = [
  ['年度', settingsYear, '西暦4桁。毎年ここを書き換える'],
  ['文化祭名', data.festivalTitle || '', '年度・名称を毎年書き換える'],
  ['テーマ', data.festivalTheme || '', '毎年書き換える'],
  ['会期', data.dates || '', '例: ' + settingsYear + '年9月18日(金)・9月19日(土)'],
  ['Day1日付', dayOne ? dayOne[1] : '', '例: 9月18日(金)'],
  ['Day2日付', dayTwo, '例: 9月19日(土)']
];

const greetingRows = (data.greetings || []).map((item) => [
  item.role || '',
  item.name || '',
  item.themeTitle || '',
  item.message || '',
  item.profileNote || '',
  item.logoUrl || ''
]);

const announcementRows = (data.announcements || []).map((item) => [
  item.timestamp || '',
  item.category || '',
  item.title || '',
  item.content || '',
  item.isPinned ? 'TRUE' : ''
]);

const projectRows = (data.projects || []).map((item) => {
  const description = [item.timeSlot ? '時間: ' + item.timeSlot : '', item.fullDetails || item.description || '']
    .filter((part) => part)
    .join('\n');
  return [
    codeOf(item.classNumber),
    item.title || '',
    item.catchphrase || '',
    item.rawCategory || item.category || '',
    item.organizer || '',
    description,
    item.duration || '',
    item.capacity || '',
    (item.rules || []).join('\n'),
    item.ticketText || (item.congestion && item.congestion.ticketRequired ? 'あり' : 'なし'),
    item.menuPrice || '',
    (item.highlights || [])[0] || '',
    (item.highlights || [])[1] || '',
    (item.highlights || [])[2] || '',
    relOf(item.imageUrl, '/classposter/'),
    relOf(item.posterPdf, '/classposter/'),
    item.building || '',
    item.floor || '',
    item.location || ''
  ];
});

const stageRows = (data.schedules || []).map((item) => [
  item.day || '',
  item.startTime || '',
  item.endTime || '',
  item.title || '',
  item.performer || '',
  item.performerType || '',
  item.venue || '',
  item.stagePosition || '',
  item.category || '',
  item.description || '',
  relOf(item.posterImage || item.image, '/SGfes/'),
  item.isImportant ? 'TRUE' : '',
  item.published === false ? 'FALSE' : 'TRUE'
]);

const fallbackSpecialRows = [
  ['校内ツアー', 'キャンパスツアー 第1回', '9月19日(土)', '10:00', '10:15', '第一体育館前', '文化祭実行委員会', '来場者・受験生・同窓生', '在校生ガイドがチャペル・第一体育館・ライブラリア・ラーニングコモンズなどを案内します。所要約15分、事前予約不要。', '参加者に特製景品'],
  ['校内ツアー', 'キャンパスツアー 第2回', '9月19日(土)', '12:00', '12:15', '第一体育館前', '文化祭実行委員会', '来場者・受験生・同窓生', '在校生ガイドが構内を案内します。所要約15分、事前予約不要。', '参加者に特製景品'],
  ['校内ツアー', 'キャンパスツアー 第3回', '9月19日(土)', '14:00', '14:15', '第一体育館前', '文化祭実行委員会', '来場者・受験生・同窓生', '在校生ガイドが構内を案内します。所要約15分、事前予約不要。', '参加者に特製景品'],
  ['スタンプラリー', 'SGfes スタンプラリー', '9月19日(土)', '', '', 'ラーニングコモンズ（ゴール）', '文化祭実行委員会', '来場者', '校内5箇所のスタンプを集めて、ゴールのラーニングコモンズへ。', '台紙は校内各所に設置。5個で特製景品。'],
  ['先輩グルメ', '先輩グルメ', '9月19日(土)', '10:00', '14:30', '清教キャンパス前 ＆ 国際交流室前', '清教学園同窓会（清教会）', '高校生・一般来場者・保護者・在校生', '卒業生による特設グルメマーケット。ウインナー、ワッフル、コーヒー、スモア、ナンカレー、綿菓子、おにぎりなど。', ''],
  ['盲導犬', '日本ライトハウス盲導犬訓練所', '9月19日(土)', '10:00', '14:30', '同窓会特別企画ブースエリア', '日本ライトハウス盲導犬訓練所', '来場者・生徒・保護者', '盲導犬育成事業の紹介とオリジナルグッズの販売。PR犬も来場します。', ''],
  ['仕事図鑑', '先輩に聞こう！未来の仕事図鑑', '9月19日(土)', '', '', '同窓会特別企画ブースエリア', '清教学園同窓会（清教会）', '在校生・来場者', '卒業生36名の仕事と進路を紹介します。公式パンフレットを配布します。', 'パンフレットPDFは /alumni/classreunion.pdf']
];

const specialRows = Array.isArray(data.specialEvents) && data.specialEvents.length > 0
  ? data.specialEvents.map((item) => [
      item.kind || '',
      item.title || '',
      item.date || '',
      item.startTime || '',
      item.endTime || '',
      item.location || '',
      item.organizer || '',
      item.audience || '',
      item.body || '',
      item.note || ''
    ])
  : fallbackSpecialRows;

const fallbackFaqRows = [
  ['アクセス・履物', '登校用の通学路「しらかしの径」の来校者利用可能時間帯を教えてください。', '登校用の通学路『しらかしの径』の来校者利用可能時間帯は午前7時～午後4時30分です。', 'What are the visitor hours for the "Shirakashi-no-Michi" path?', 'Visitor access hours for the school path "Shirakashi-no-Michi" are 7:00 AM – 4:30 PM.', 'アクセス・通学路'],
  ['アクセス・履物', 'スリッパや上履きは必要ですか？（校内の履物ルール）', '校内は土足のままご入場いただけます。上履きやスリッパへの履き替えは不要です。', 'Do I need indoor shoes or slippers? (Footwear rules)', 'Outdoor shoes are permitted inside school buildings. You do not need to bring or change into indoor slippers or shoes.', '履物・土足OK'],
  ['アクセス・履物', '駐車場や駐輪場はありますか？', '校内および周辺に一般来場者用の駐車場・駐輪場は一切ございません。近隣住民の皆様のご迷惑となりますので、お車および自転車でのご来校は固くお断りいたします。公共交通機関（南海高野線・近鉄長野線 河内長野駅より徒歩）をご利用ください。', 'Is there parking for cars or bicycles?', 'There is no visitor car or bicycle parking on campus or nearby. Visiting by car or bicycle is strictly prohibited. Please use public transportation (walking from Kawachinagano Station).', '駐車場・駐輪場なし'],
  ['整理券・観覧', '整理券が必要な企画はどのように見分けますか？', '本アプリの「クラス企画一覧」または「リアルタイム混雑状況」画面で「🎫 整理券制」のバッジが表示されている企画が対象です。各クラス（教室）の近くにQRコードが掲示されており、そちらをスキャンして整理券を取得できます。', 'How do I know which projects require tickets?', 'Projects marked with the "Ticket Required" badge on the Projects or Live Congestion page require tickets. A QR code is posted near each classroom—scan it with your phone to obtain your ticket.', '整理券対象'],
  ['整理券・観覧', '整理券はどこで・どのように取得できますか？', '整理券対象クラスの近くにQRコードが掲示されています。スマートフォンのカメラでQRコードをスキャンして整理券を取得できます。なお、混雑状況や定員に達した場合は一時発券が停止・終了することがあります。', 'Where and how do I get a numbered ticket?', 'Numbered tickets can be obtained by scanning the QR code posted near each classroom with your smartphone camera. Please note that ticket distribution may be temporarily suspended if capacity is reached.', 'QRコード整理券'],
  ['救護・AED・落とし物', '体調が悪くなった場合や怪我をした場合はどうすればいいですか？', '本館1階の「保健室（救護所）」に養護教諭が常駐しています。また、お近くの教職員にお声がけいただければ、迅速に救護室へご案内・手配いたします。', 'What should I do if I feel unwell or get injured?', 'A first-aid station is located in the Health Room (Main Building 1F) with a school nurse on duty. You can also alert any nearby faculty member.', '救護室・体調不良'],
  ['救護・AED・落とし物', 'AED（自動体外式除細動器）の設置場所はどこですか？', 'AEDの設置場所は本アプリの「校内マップ」をご参照ください。万一の緊急時には、直ちにお近くの教職員へお知らせください。', 'Where are the AED units located on campus?', 'Please refer to the "Campus Map" in this app for AED locations. In an emergency, alert the nearest faculty member immediately.', 'AED・マップ参照'],
  ['救護・AED・落とし物', '落とし物・忘れ物をした／拾った場合は？', '校内での落とし物・お忘れ物はすべて「B棟1階の生活部」に集約・保管されます。お心当たりのある方や拾得された方は、B棟1階の生活部またはお近くの教職員までお届け・お越しください。', 'Where is the Lost and Found located?', 'All lost and found items on campus are collected and kept at the Life Department on the 1st floor of Building B. Please visit B Building 1F Life Department or notify nearby faculty.', '落とし物・生活部'],
  ['禁止事項・マナー・分別', 'ゴミの分別はどうすればいいですか？', '校内のゴミ箱をご利用の際は、可燃ごみとペットボトルの分別回収にご協力をお願いいたします。', 'How should trash be sorted on campus?', 'When disposing of trash on campus, please cooperate by sorting garbage into burnable trash and PET bottles.', 'ゴミ分別'],
  ['禁止事項・マナー・分別', '写真や動画の撮影およびSNSへの投稿に関するルールは？', '生徒および来場者のプライバシー・肖像権保護のため、写真や動画のSNS投稿は絶対にやめてください。また、無断での特定個人の撮影や盗撮行為は固く禁止されています。', 'What are the rules regarding photography and social media posting?', 'To protect the privacy and portrait rights of students and visitors, posting photos or videos to social media is strictly prohibited. Filming individuals without permission is also forbidden.', 'SNS投稿禁止'],
  ['禁止事項・マナー・分別', '立ち入り禁止エリアについて教えてください。', '使用されていない教室、屋上、立ち入り禁止の表示がある場所への立ち入りは禁止です。', 'Which areas are off-limits to visitors?', 'Entry into unused classrooms, rooftops, and any locations with "Off Limits / Keep Out" signs is strictly prohibited.', '立入禁止'],
  ['禁止事項・マナー・分別', '校内での喫煙や飲酒は可能ですか？', '学校教育施設につき、敷地内および学校周辺は「全面禁煙（加熱式タバコ・電子タバコ含む）」です。また、酒類の持ち込みおよび飲酒状態でのご入場は固くお断りいたします。', 'Is smoking or alcohol allowed on campus?', 'The entire campus and surroundings are strictly non-smoking (including e-cigarettes/vapes). Alcoholic beverages and intoxicated entry are strictly prohibited.', '禁煙・禁酒']
];

const faqRows = Array.isArray(data.faq) && data.faq.length > 0
  ? data.faq.map((item) => [
      item.category || '',
      item.question || '',
      item.answer || '',
      item.questionEn || '',
      item.answerEn || '',
      item.tag || ''
    ])
  : fallbackFaqRows;

const guide = [
  ['SGfes データ管理シート', ''],
  ['', ''],
  ['このシートは、文化祭サイトの内容を1か所で直すためのものです。年はファイル名に入れていません。毎年コピーして使います。', ''],
  ['直したあと、Apps Script の cwSyncContentToD1 を1回実行すると、サイトのデータに反映されます。', ''],
  ['Google スプレッドシートで使うときは、Google ドライブにアップロードしてスプレッドシートとして開きます。Apps Script のスクリプトプロパティ CONTENT_SHEET_ID に、そのシートの ID を入れてください。', ''],
  ['', ''],
  ['タブ', '管理する内容'],
  ['設定', '年度・文化祭名・テーマ・会期・Day1日付・Day2日付'],
  ['挨拶', '理事長・校長・生徒会長・文化祭実行委員長の挨拶'],
  ['お知らせ', 'サイトに出すお知らせ'],
  ['クラス企画', '各クラスの企画と場所。行を足せばクラスを増やせる'],
  ['ステージ企画', '体育館などの演目と時間。行を足せば演目を増やせる'],
  ['特設企画', '校内ツアー・スタンプラリー・同窓会などの企画。行を足せば企画を増やせる'],
  ['FAQ', 'よくある質問と回答（日本語・英語）'],
  ['年次更新チェック', '年度を変えたときに、シートでは変わらない場所の一覧'],
  ['', ''],
  ['毎年の更新手順', ''],
  ['1. このファイルをコピーして、次の年のフォルダに置きます。ファイル名は変えなくてかまいません。', ''],
  ['2. 設定タブの「年度」「文化祭名」「テーマ」「会期」「Day1日付」「Day2日付」を書き換えます。', ''],
  ['3. 挨拶・お知らせ・特設企画・クラス企画・ステージ企画の本文や日付を書き換えます。本文の中の年（例: SGfes2026）は自動で変わりません。', ''],
  ['4. 年次更新チェックのタブを見て、サイト側で手で直す場所があれば直します。', ''],
  ['5. Apps Script の cwPreviewContent で件数を確かめ、cwSyncContentToD1 を実行します。', ''],
  ['', ''],
  ['行を増やすとき（来年度以降のクラス・演目・特設企画）', ''],
  ['クラス企画: 最終行の下に新しい行を足すだけです。クラス欄は 1K / 1L / 2L のように書きます（A〜Z が使えます）。棟・階・会場を入れると、その場所で表示されます。', ''],
  ['ステージ企画: 行を足すだけです。会場・種別・分類は自由に書けます。新しい会場名は、タイムテーブルの会場タブに自動で追加されます。', ''],
  ['特設企画: 行を足すだけです。区分は自由に書けます。新しい区分は、ホームの「特設企画」に区分ごとに自動でまとまります。', ''],
  ['クラスの並び: クラス一覧の学年タブは、データにある学年から自動で作られます。', ''],
  ['', ''],
  ['書き方のきまり', ''],
  ['クラスは 1A / 1年A組 / 1-A のどれでも通ります。', ''],
  ['ポスター: 「画像」「PDF」に Google ドライブのリンクを入れて cwSyncPostersToD1 を実行すると、ポスターを D1 に送れます（1件1.4MBまで）。cwSyncContentToD1 も実行してください。', ''],
  ['画像とPDFにファイル名だけを書いたときは、今までどおりリポジトリのファイルを使います。例: 1-A.png。', ''],
  ['説明の「会場: 」「時間: 」の行は、会場と時間として別に取り込みます。', ''],
  ['時刻は 9:00 でも 09:00 でも通ります。所要時間は開始と終了から作ります。', ''],
  ['「TRUE」はオン、「FALSE」はオフです。', ''],
  ['', ''],
  ['気をつけること', ''],
  ['送信すると、そのタブの内容がサイトの内容と入れ替わります。行を消すと、その項目も消えます。', ''],
  ['タブを空にすると、そのタブのデータは消えます。'],
  ['設定タブを空にしても、前の年度や会期は残ります。'],
  ['タブ名を変えたりタブを消したりすると、エラーで止まります。'],
  ['混雑状況はこのシートにありません。別の status シートで管理します。', ''],
  ['', ''],
  ['くわしい手順', 'docs/管理シート.md を見てください。']
];

const yearCheckRows = [
  ['すでに自動', 'ヘッダー（Navbar）', '年度の表示', '設定タブの「年度」に追従', 'src/components/Navbar.tsx'],
  ['すでに自動', 'ホーム上部の年度チップ（HomeView）', '年度の表示', '設定タブの「年度」に追従', 'src/components/HomeView.tsx'],
  ['すでに自動', 'メニュー・目次（TableOfContentsModal）', '年度の表示', '設定タブの「年度」に追従', 'src/components/TableOfContentsModal.tsx'],
  ['すでに自動', '管理画面ヘッダー（AdminView）', '文化祭名の年', '設定タブの「年度」に追従。管理画面の開催情報から変更も可能', 'src/components/AdminView.tsx'],
  ['すでに自動', '展示モニター（MonitorSignageView）', '年', '設定タブの「年度」に追従', 'src/components/MonitorSignageView.tsx'],
  ['すでに自動', 'マイタイムラインの共有文', '年度・ハッシュタグ', '設定タブの「年度」に追従', 'src/components/MyTimelineView.tsx'],
  ['すでに自動', '文字サイズの見本（SettingsModal）', 'SGfes', '年を消した', 'src/components/SettingsModal.tsx'],
  ['すでに自動', 'クラス一覧の学年タブ・タイムテーブルの会場タブ', '学年・会場の選択肢', 'データにある学年・会場から自動で作成', 'src/components/ClassesView.tsx / ScheduleView.tsx'],
  ['手で直す', 'タイムテーブルの日付表示と共有文', '1日目 9/18(金)、2日目 9/19(土)、9/18・19', '会期に合わせて書き換える', 'src/components/ScheduleView.tsx（250・275・523・524・984・1018行付近）'],
  ['手で直す', '校内ツアーの日程（固定ページ）', '文化祭2日目・9/19、Sep 19', '特設企画タブとは別の固定表示。会期に合わせて書き換える', 'src/components/CampusTourSection.tsx（165・279行付近）'],
  ['手で直す', '同窓会企画の日付（固定ページ）', '2026年9月19日(土) / Sep 19, 2026', '年と日付を書き換える', 'src/components/AlumniSection.tsx（50・94・501・502行付近）'],
  ['手で直す', 'スタンプラリーの日付（固定ページ）', '9月19日（2日目）', '会期に合わせて書き換える', 'src/components/StampRallySection.tsx（167・298行付近）'],
  ['手で直す', 'クラス詳細の共有文', '【2026 Seikyo Festival】', '年を書き換える', 'src/components/ClassDetailModal.tsx（103行付近）'],
  ['手で直す', '画像の代替テキスト（PosterImage）', 'SGfes 2026', '年を書き換える', 'src/components/PosterImage.tsx（104行付近）'],
  ['手で直す', 'マップ・マナーなど固定ページ（FaqMannersView）', '本文に年が入っていれば固定', '必要なら書き換える', 'src/components/FaqMannersView.tsx'],
  ['手で直す', 'フッター', '文化祭名の初期値・© 2026 など（固定のまま）', '変える機能は入れていない。年度を変えるときは手で書き換える', 'src/components/Footer.tsx'],
  ['手で直す', 'フッターの制作クレジット', 'SYSTEM PRODUCED BY 2026年コアメンバー', '制作した年のクレジットなので、そのままでよい', 'src/components/Footer.tsx（47行付近）'],
  ['手で直す', '表示文言の初期値（i18n）', 'academicYear 2026年度、heroLead 内の「2026年度」「9月18日・19日」「全21クラス」', '画面の年度は設定から出るが、説明文は固定。必要なら書き換える', 'src/utils/i18n.tsx（322・340・342・345・599・617・619・622行付近）'],
  ['手で直す', 'アプリの初期データ', '文化祭名・会期・挨拶・お知らせの2026', 'D1が空のときだけ使う初期値。必要なら書き換える', 'src/data/defaultData.ts'],
  ['手で直す', '演目名の初期データ', 'Seikyo Night Fes 2026', 'シートの演目名で上書きされる。必要なら書き換える', 'src/data/scheduleData.ts（399行付近）'],
  ['手で直す', 'ブラウザ保存のキー名', 'seikyo_fes_2026_...', '変えなくても動く。年ごとにデータを分けるなら変更', 'src/utils/storage.ts・src/components/MyTimelineView.tsx'],
  ['手で直す', '旧GASの会期', '2026年9月18日(金)・9月19日(土)', '使わない旧スクリプト。必要なら書き換える', 'gas/uploadContent.gs（52行付近）'],
  ['シートで直す', '挨拶タブの本文・タイトル', 'SGfes2026へようこそ など', 'シートの挨拶タブで書き換える', 'スプレッドシート 挨拶タブ'],
  ['シートで直す', 'お知らせタブの日時・内容', '2026/09/15 08:00 など', 'シートのお知らせタブで書き換える', 'スプレッドシート お知らせタブ'],
  ['シートで直す', '特設企画タブの日付・内容', '9月19日(土) など', 'シートの特設企画タブで書き換える', 'スプレッドシート 特設企画タブ']
];

const guideHeadings = ['タブ', '書き方のきまり', '気をつけること', 'くわしい手順', '毎年の更新手順', '行を増やすとき（来年度以降のクラス・演目・特設企画）'];

const workbook = new ExcelJS.Workbook();
workbook.creator = 'SGfes Viewing Guide';
workbook.created = new Date();

const headerFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F2937' } };
const headerFont = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
const bodyFont = { size: 11 };

function addSheet(name, headers, rows, widths, wrapColumns) {
  const sheet = workbook.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 1 }] });
  sheet.addRow(headers);
  const header = sheet.getRow(1);
  header.height = 26;
  header.eachCell((cell) => {
    cell.fill = headerFill;
    cell.font = headerFont;
    cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
    cell.border = { bottom: { style: 'thin', color: { argb: 'FF9CA3AF' } } };
  });
  rows.forEach((values) => {
    const row = sheet.addRow(values);
    row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      cell.font = bodyFont;
      cell.alignment = {
        vertical: 'top',
        wrapText: Boolean(wrapColumns && wrapColumns.includes(colNumber))
      };
      cell.border = { bottom: { style: 'hair', color: { argb: 'FFD1D5DB' } } };
    });
  });
  headers.forEach((_, index) => {
    sheet.getColumn(index + 1).width = widths[index] || 18;
  });
  if (rows.length > 0) {
    sheet.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: 1, column: headers.length }
    };
  }
  return sheet;
}

const guideSheet = workbook.addWorksheet('使い方', { views: [{ state: 'frozen', ySplit: 1 }] });
guide.forEach((values, index) => {
  const row = guideSheet.addRow(values);
  row.eachCell((cell) => {
    cell.alignment = { vertical: 'top', wrapText: true };
    cell.font = { size: 11 };
  });
  if (index === 0) {
    row.font = { bold: true, size: 16 };
  }
  if (guideHeadings.includes(values[0])) {
    row.font = { bold: true, size: 12, color: { argb: 'FF1F2937' } };
  }
});
guideSheet.getColumn(1).width = 78;
guideSheet.getColumn(2).width = 62;

addSheet('設定', ['項目', '値', 'メモ'], settings, [16, 70, 40], [2, 3]);
addSheet('挨拶', ['役職', '氏名', 'タイトル', '本文', '補足', 'ロゴURL'], greetingRows, [18, 18, 28, 80, 26, 26], [3, 4, 5]);
addSheet('お知らせ', ['日時', '分類', 'タイトル', '内容', '固定'], announcementRows, [18, 14, 46, 70, 8], [3, 4]);
addSheet(
  'クラス企画',
  ['クラス', 'タイトル', 'キャッチコピー', 'カテゴリ', '団体名', '説明', '所要時間', '定員', '注意', '整理券', '価格', '見どころ1', '見どころ2', '見どころ3', '画像', 'PDF', '棟', '階', '会場'],
  projectRows,
  [8, 30, 42, 16, 12, 80, 12, 10, 40, 10, 10, 30, 30, 30, 16, 16, 10, 8, 22],
  [2, 3, 6, 9, 12, 13, 14, 19]
);
addSheet(
  'ステージ企画',
  ['日程', '開始', '終了', '演目', '出演', '種別', '会場', '舞台位置', '分類', '説明', '画像', '重要', '公開'],
  stageRows,
  [10, 8, 8, 34, 26, 10, 22, 14, 14, 70, 20, 8, 8],
  [4, 5, 7, 10]
);
addSheet(
  '特設企画',
  ['区分', '名称', '日付', '開始', '終了', '場所', '主催', '対象', '内容', '補足'],
  specialRows,
  [14, 34, 16, 8, 8, 32, 28, 30, 70, 34],
  [2, 6, 7, 8, 9, 10]
);
addSheet(
  'FAQ',
  ['分類', '質問', '回答', '質問(英語)', '回答(英語)', 'タグ'],
  faqRows,
  [22, 44, 70, 44, 70, 20],
  [2, 3, 4, 5]
);
addSheet(
  '年次更新チェック',
  ['状態', '場所', 'いまの表示', '対応', 'ファイル'],
  yearCheckRows,
  [12, 34, 48, 48, 42],
  [2, 3, 4, 5]
);

const outDir = path.join(root, 'スプレッドシート');
mkdirSync(outDir, { recursive: true });
const outFile = outArg
  ? outArg
  : path.join(outDir, 'SGfes_データ管理.xlsx');
await workbook.xlsx.writeFile(outFile);

console.log('書き出しました: ' + outFile + (liveSource ? '（サイトの現在のデータから）' : '（サイトの初期データから）'));
console.log('クラス企画 ' + projectRows.length + ' 件 / ステージ ' + stageRows.length + ' 件 / 挨拶 ' + greetingRows.length + ' 件 / お知らせ ' + announcementRows.length + ' 件 / 特設 ' + specialRows.length + ' 件 / FAQ ' + faqRows.length + ' 件');
