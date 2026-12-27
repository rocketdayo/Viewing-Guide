const CW_PROP_SHEET_ID = 'CONTENT_SHEET_ID';
const CW_DEFAULT_BASE_URL = 'https://sgfesonline.com';
const CW_ADMIN_PASSWORD_PROPERTY = 'ADMIN_PASSWORD';

const CW_TABS = {
  settings: '設定',
  greetings: '挨拶',
  announcements: 'お知らせ',
  projects: 'クラス企画',
  stage: 'ステージ企画',
  special: '特設企画',
  faq: 'FAQ',
  yearSettings: '年次設定'
};

const CW_HEADERS = {
  settings: ['項目', '値', 'メモ'],
  greetings: ['役職', '氏名', 'タイトル', '本文', '補足', 'ロゴURL'],
  announcements: ['日時', '分類', 'タイトル', '内容', '固定'],
  projects: [
    'クラス',
    'タイトル',
    'キャッチコピー',
    'カテゴリ',
    '団体名',
    '説明',
    '所要時間',
    '定員',
    '注意',
    '整理券',
    '価格',
    '見どころ1',
    '見どころ2',
    '見どころ3',
    'ポスター画像',
    'ポスターPDF',
    '棟',
    '階',
    '会場'
  ],
  stage: ['日程', '開始', '終了', '演目', '出演', '種別', '会場', '舞台位置', '分類', '説明', 'ポスター画像', '重要', '公開'],
  special: ['区分', '名称', '日付', '開始', '終了', '場所', '主催', '対象', '内容', '補足'],
  faq: ['分類', '質問', '回答', '質問(英語)', '回答(英語)', 'タグ'],
  yearSettings: ['項目', '値', 'メモ']
};

const CW_SPECIAL_KINDS = {
  '校内ツアー': 'tour',
  'スタンプラリー': 'stamp',
  '先輩グルメ': 'gourmet',
  '盲導犬': 'guideDog',
  '仕事図鑑': 'career'
};

const CW_BUILDINGS = ['C棟', 'M棟', '本館', '新館', '特別棟', 'チャペル', '体育館', '中庭・屋外', '食堂', 'カフェテリア', 'キャンパス前・屋外'];

const CW_YEAR_KEYS = {
  '年度表示': 'headerYear',
  'タイムテーブル 1日目の表示': 'day1Label',
  'タイムテーブル 2日目の表示': 'day2Label',
  'タイムテーブル 両日の表示': 'bothDaysLabel',
  '校内ツアーの日付表示': 'tourDate',
  '同窓会企画の日付表示': 'alumniDate',
  'スタンプラリーの日付表示': 'stampDate',
  '共有文の文化祭名': 'shareFestival'
};

function cwSetupWorkbook() {
  const props = PropertiesService.getScriptProperties();
  let book = null;
  const existingId = props.getProperty(CW_PROP_SHEET_ID);
  if (existingId) {
    try {
      book = SpreadsheetApp.openById(existingId);
    } catch (error) {
      book = null;
    }
  }
  if (!book) {
    book = SpreadsheetApp.create('SGfes データ管理');
    props.setProperty(CW_PROP_SHEET_ID, book.getId());
  }

  Object.keys(CW_TABS).forEach(function (key) {
    cwEnsureSheet(book, CW_TABS[key], CW_HEADERS[key]);
  });
  cwRemoveDefaultSheet(book);

  const content = cwFetchContent();
  if (content) {
    cwSeedWorkbook(book, content);
  }

  const url = book.getUrl();
  Logger.log('データ管理シート: ' + url);
  return { status: 'success', id: book.getId(), url: url };
}

function cwSyncContentToD1() {
  const book = cwOpenBook();
  Object.keys(CW_TABS).forEach(function (key) {
    if (key === 'yearSettings') return;
    if (!book.getSheetByName(CW_TABS[key])) {
      throw new Error(CW_TABS[key] + ' タブが見つかりません。タブ名を変えたり消したりしないでください');
    }
  });
  const settings = cwReadSettings(book);
  const greetings = cwReadGreetings(book);
  const announcements = cwReadAnnouncements(book);
  const projects = cwReadProjects(book);
  const schedules = cwReadStage(book, settings);
  const specialEvents = cwReadSpecial(book);
  const faq = cwReadFaq(book);
  const siteTexts = cwReadYearSettings(book);

  const payload = {};
  const year = Number(settings['年度']);
  if (year) payload.festivalYear = year;
  if (settings['文化祭名']) payload.festivalTitle = settings['文化祭名'];
  if (settings['テーマ']) payload.festivalTheme = settings['テーマ'];
  if (settings['会期']) payload.dates = settings['会期'];
  payload.greetings = greetings;
  payload.announcements = announcements;
  payload.projects = projects;
  payload.schedules = schedules;
  payload.specialEvents = specialEvents;
  payload.faq = faq;
  payload.siteTexts = siteTexts;

  const updatedAt = cwPutContent(payload);
  const message =
    'クラス企画 ' + projects.length + ' 件 / 挨拶 ' + greetings.length + ' 件 / お知らせ ' + announcements.length +
    ' 件 / ステージ ' + schedules.length + ' 件 / 特設 ' + specialEvents.length + ' 件 / FAQ ' + faq.length + ' 件 / 年次設定 ' + Object.keys(siteTexts).length + ' 件を保存しました ' +
    updatedAt +
    '\n空のタブは 0 件で送りました。そのタブの内容は消えています。';
  Logger.log(message);
  return {
    status: 'success',
    updatedAt: updatedAt,
    counts: {
      projects: projects.length,
      greetings: greetings.length,
      announcements: announcements.length,
      schedules: schedules.length,
      specialEvents: specialEvents.length,
      faq: faq.length,
      siteTexts: Object.keys(siteTexts).length
    },
    message: message
  };
}

function cwPreviewContent() {
  const book = cwOpenBook();
  const settings = cwReadSettings(book);
  const result = {
    settings: Object.keys(settings).length,
    greetings: cwReadGreetings(book).length,
    announcements: cwReadAnnouncements(book).length,
    projects: cwReadProjects(book).length,
    schedules: cwReadStage(book, settings).length,
    specialEvents: cwReadSpecial(book).length,
    faq: cwReadFaq(book).length,
    siteTexts: Object.keys(cwReadYearSettings(book)).length
  };
  Logger.log(JSON.stringify(result));
  return result;
}

function cwOpenBook() {
  const id = PropertiesService.getScriptProperties().getProperty(CW_PROP_SHEET_ID);
  if (id) {
    return SpreadsheetApp.openById(id);
  }
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) {
    return active;
  }
  throw new Error('スクリプトプロパティ ' + CW_PROP_SHEET_ID + ' を設定するか、スプレッドシートに紐づけて実行してください');
}

function cwCloudBaseUrl() {
  const configured = PropertiesService.getScriptProperties().getProperty('CLOUD_BASE_URL');
  const base = configured || CW_DEFAULT_BASE_URL;
  return base.replace(/\/+$/, '');
}

function cwFetchContent() {
  try {
    const response = UrlFetchApp.fetch(cwCloudBaseUrl() + '/api/content', {
      method: 'get',
      muteHttpExceptions: true
    });
    const parsed = JSON.parse(response.getContentText());
    if (parsed && parsed.success && parsed.data) {
      return parsed.data;
    }
    return null;
  } catch (error) {
    Logger.log('現在のデータを取得できませんでした: ' + error.toString());
    return null;
  }
}

function cwLoginToken() {
  const password = PropertiesService.getScriptProperties().getProperty(CW_ADMIN_PASSWORD_PROPERTY);
  if (!password) {
    throw new Error('スクリプトプロパティ ' + CW_ADMIN_PASSWORD_PROPERTY + ' が設定されていません');
  }

  const baseUrl = cwCloudBaseUrl();
  const loginResponse = UrlFetchApp.fetch(baseUrl + '/api/admin/login', {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({ password: password }),
    muteHttpExceptions: true
  });
  const login = JSON.parse(loginResponse.getContentText());
  if (!login.success || !login.token) {
    throw new Error('ログインに失敗しました: ' + loginResponse.getResponseCode() + ' ' + loginResponse.getContentText());
  }
  return login.token;
}

function cwPutContent(data) {
  const baseUrl = cwCloudBaseUrl();
  const token = cwLoginToken();

  const saveResponse = UrlFetchApp.fetch(baseUrl + '/api/content', {
    method: 'put',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + token },
    payload: JSON.stringify({ data: data }),
    muteHttpExceptions: true
  });
  const saved = JSON.parse(saveResponse.getContentText());
  if (!saved.success) {
    throw new Error('保存に失敗しました: ' + saveResponse.getResponseCode() + ' ' + saveResponse.getContentText());
  }
  return saved.updatedAt;
}

function cwSyncPostersToD1() {
  const book = cwOpenBook();
  const projectSheet = book.getSheetByName(CW_TABS.projects);
  if (!projectSheet) {
    throw new Error(CW_TABS.projects + ' タブが見つかりません。タブ名を変えたり消したりしないでください');
  }
  const stageSheet = book.getSheetByName(CW_TABS.stage);
  if (!stageSheet) {
    throw new Error(CW_TABS.stage + ' タブが見つかりません。タブ名を変えたり消したりしないでください');
  }
  const baseUrl = cwCloudBaseUrl();
  const state = { token: '' };
  const uploaded = [];
  const skipped = [];
  const errors = [];

  const projectRows = projectSheet.getDataRange().getDisplayValues();
  for (let i = 1; i < projectRows.length; i++) {
    const code = cwClassCode(projectRows[i][0]);
    if (!code) continue;
    const imageText = String(projectRows[i][14] || '').trim();
    if (imageText) {
      cwUploadPoster(
        baseUrl,
        state,
        code,
        imageText,
        cwDriveFileId(imageText),
        cwPosterAssetName(code, 'image'),
        'classposter',
        'image',
        uploaded,
        skipped,
        errors
      );
    }
    const pdfText = String(projectRows[i][15] || '').trim();
    if (pdfText) {
      cwUploadPoster(
        baseUrl,
        state,
        code,
        pdfText,
        cwDriveFileId(pdfText),
        cwPosterAssetName(code, 'pdf'),
        'classposter',
        'pdf',
        uploaded,
        skipped,
        errors
      );
    }
  }

  const stageRows = stageSheet.getDataRange().getDisplayValues();
  for (let i = 1; i < stageRows.length; i++) {
    const title = String(stageRows[i][3] || '').trim();
    if (!title) continue;
    const text = String(stageRows[i][10] || '').trim();
    if (!text) continue;
    const fileId = cwDriveFileId(text);
    cwUploadPoster(
      baseUrl,
      state,
      'ステージ ' + title,
      text,
      fileId,
      fileId ? cwStagePosterName(fileId) : '',
      'stageposter',
      'image',
      uploaded,
      skipped,
      errors
    );
  }

  const stageCount = uploaded.filter(function (name) {
    return name.indexOf('stageposter/') === 0;
  }).length;
  const classCount = uploaded.length - stageCount;
  const message =
    'ポスター送信 ' + uploaded.length + ' 件（クラス ' + classCount + ' 件 / ステージ ' + stageCount +
    ' 件） / Drive以外のためスキップ ' + skipped.length + ' 件 / エラー ' + errors.length + ' 件';
  Logger.log(message);
  if (uploaded.length) Logger.log('送信: ' + uploaded.join(', '));
  if (skipped.length) Logger.log('スキップ: ' + skipped.join('\n'));
  if (errors.length) Logger.log('エラー: ' + errors.join('\n'));
  return { status: errors.length ? 'partial' : 'success', uploaded: uploaded, skipped: skipped, errors: errors, message: message };
}

function cwUploadPoster(baseUrl, state, label, text, fileId, name, folder, kind, uploaded, skipped, errors) {
  if (!fileId) {
    skipped.push(label + ' ' + text);
    return;
  }
  try {
    const driveFile = DriveApp.getFileById(fileId);
    const blob = driveFile.getBlob();
    const mime = blob.getContentType() || '';
    const bytes = blob.getBytes();
    if (kind === 'image' && mime && mime.indexOf('image/') !== 0) {
      errors.push(label + ' ' + driveFile.getName() + ' は画像ではありません');
      return;
    }
    if (bytes.length > 1400000) {
      errors.push(label + ' ' + driveFile.getName() + ' は大きすぎます（1.4MBまで）');
      return;
    }
    if (!state.token) state.token = cwLoginToken();
    const response = UrlFetchApp.fetch(baseUrl + '/api/assets/' + folder + '/' + encodeURIComponent(name), {
      method: 'put',
      contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + state.token },
      payload: JSON.stringify({ data: Utilities.base64Encode(bytes), mime: mime }),
      muteHttpExceptions: true
    });
    const parsed = JSON.parse(response.getContentText());
    if (!parsed.success) {
      errors.push(label + ' ' + name + ': ' + (parsed.error || response.getResponseCode()));
      return;
    }
    uploaded.push(folder + '/' + name);
  } catch (error) {
    errors.push(label + ' ' + text + ': ' + error.toString());
  }
}

function cwDriveFileId(value) {
  const text = String(value || '').trim();
  let match = text.match(/drive\.google\.com\/(?:file\/d\/?|open\?id=|uc\?id=)([A-Za-z0-9_-]{10,})/);
  if (!match) match = text.match(/[?&]id=([A-Za-z0-9_-]{10,})/);
  if (!match) match = text.match(/^([A-Za-z0-9_-]{20,})$/);
  return match ? match[1] : '';
}

function cwPosterAssetName(code, kind) {
  const letter = code.charAt(1).toUpperCase();
  const ext = kind === 'pdf' ? 'pdf' : 'png';
  return code.charAt(0) + '-' + letter + '.' + ext;
}

function cwStagePosterName(fileId) {
  return 'stage-' + fileId + '.png';
}

function cwStageImagePath(value) {
  const text = String(value || '').trim();
  if (!text) return '';
  const fileId = cwDriveFileId(text);
  if (fileId) return '/stageposter/' + cwStagePosterName(fileId);
  if (text.indexOf('stageposter/') === 0) return '/' + text;
  return cwAssetPath(text, '/SGfes/');
}

function cwProjectAssetPath(value, code, kind, base) {
  const text = String(value || '').trim();
  if (!text) return '';
  if (cwDriveFileId(text)) return base + cwPosterAssetName(code, kind);
  return cwAssetPath(text, base);
}

function cwEnsureSheet(book, name, headers) {
  let sheet = book.getSheetByName(name);
  if (!sheet) {
    sheet = book.insertSheet(name);
  }
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function cwRemoveDefaultSheet(book) {
  if (book.getSheets().length <= 1) return;
  const sheet = book.getSheetByName('シート1') || book.getSheetByName('Sheet1');
  if (sheet) {
    book.deleteSheet(sheet);
  }
}

function cwSeedWorkbook(book, content) {
  cwSeedSettings(book, content);
  cwSeedGreetings(book, content);
  cwSeedAnnouncements(book, content);
  cwSeedProjects(book, content);
  cwSeedStage(book, content);
  cwSeedSpecial(book, content);
  cwSeedFaq(book, content);
  cwSeedYearSettings(book, content);
}

function cwImportFromD1() {
  const content = cwFetchContent();
  if (!content) {
    throw new Error('D1 から現在のデータを取得できませんでした');
  }
  const book = cwOpenBook();
  Object.keys(CW_TABS).forEach(function (key) {
    cwEnsureSheet(book, CW_TABS[key], CW_HEADERS[key]);
  });
  const projectLinks = cwPosterLinksByKey(book, CW_TABS.projects, function (row) {
    return cwClassCode(row[0]);
  }, [14, 15]);
  const stageLinks = cwPosterLinksByKey(book, CW_TABS.stage, function (row) {
    return cwStageRowKey(row);
  }, [10]);
  const projectData = cwProjectRows(content.projects);
  cwApplyPosterLinks(projectData, projectLinks, function (row) {
    return cwClassCode(row[0]);
  }, [14, 15]);
  const stageData = cwStageRows(content.schedules);
  cwApplyPosterLinks(stageData, stageLinks, function (row) {
    return cwStageRowKey(row);
  }, [10]);
  const counts = {
    settings: cwWriteRows(book, CW_TABS.settings, CW_HEADERS.settings, cwSettingsRows(content)),
    greetings: cwWriteRows(book, CW_TABS.greetings, CW_HEADERS.greetings, cwGreetingRows(content.greetings)),
    announcements: cwWriteRows(book, CW_TABS.announcements, CW_HEADERS.announcements, cwAnnouncementRows(content.announcements)),
    projects: cwWriteRows(book, CW_TABS.projects, CW_HEADERS.projects, projectData),
    schedules: cwWriteRows(book, CW_TABS.stage, CW_HEADERS.stage, stageData),
    specialEvents: cwWriteRows(book, CW_TABS.special, CW_HEADERS.special, cwSpecialRows(content.specialEvents)),
    faq: cwWriteRows(book, CW_TABS.faq, CW_HEADERS.faq, cwFaqRows(content.faq)),
    siteTexts: cwWriteRows(book, CW_TABS.yearSettings, CW_HEADERS.yearSettings, cwYearSettingsRows(content))
  };
  const message =
    'D1 の内容をシートに取り込みました。クラス企画 ' + counts.projects + ' 件 / 挨拶 ' + counts.greetings +
    ' 件 / お知らせ ' + counts.announcements + ' 件 / ステージ ' + counts.schedules +
    ' 件 / 特設 ' + counts.specialEvents + ' 件 / FAQ ' + counts.faq + ' 件 / 年次設定 ' + counts.siteTexts + ' 件';
  Logger.log(message);
  return { status: 'success', counts: counts, message: message };
}

function cwPosterLinksByKey(book, name, keyOf, cols) {
  const sheet = book.getSheetByName(name);
  const links = Object.create(null);
  if (!sheet) return links;
  const rows = sheet.getDataRange().getDisplayValues();
  for (let i = 1; i < rows.length; i++) {
    const key = keyOf(rows[i]);
    if (!key) continue;
    const found = Object.create(null);
    cols.forEach(function (col) {
      const text = String(rows[i][col] || '').trim();
      if (cwDriveFileId(text)) found[col] = text;
    });
    if (Object.keys(found).length) links[key] = found;
  }
  return links;
}

function cwApplyPosterLinks(rows, links, keyOf, cols) {
  rows.forEach(function (row) {
    const found = links[keyOf(row)];
    if (!found) return;
    cols.forEach(function (col) {
      if (found[col]) row[col] = found[col];
    });
  });
}

function cwStageRowKey(row) {
  const day = cwDay(row[0], {});
  const start = cwTime(row[1]);
  const title = String(row[3] || '').trim();
  if (!title) return '';
  return day + '|' + start + '|' + title;
}

function cwWriteRows(book, name, headers, rows) {
  const sheet = cwEnsureSheet(book, name, headers);
  const lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    const width = Math.max(headers.length, sheet.getLastColumn());
    sheet.getRange(2, 1, lastRow - 1, width).clearContent();
  }
  if (rows.length > 0) {
    sheet.getRange(2, 1, rows.length, headers.length).setValues(rows);
  }
  return rows.length;
}

function cwSettingsRows(content) {
  const year = cwYearOf(content.dates || content.festivalTitle || '');
  const dates = cwSplitDates(content.dates || '');
  return [
    ['年度', year || '', '西暦4桁'],
    ['文化祭名', content.festivalTitle || '', ''],
    ['テーマ', content.festivalTheme || '', ''],
    ['会期', content.dates || '', '例: 2027年9月18日(金)・9月19日(土)'],
    ['Day1日付', dates[0], '例: 9月18日(金)'],
    ['Day2日付', dates[1], '例: 9月19日(土)']
  ];
}

function cwSplitDates(text) {
  const parts = String(text || '').replace(/^\d{4}年?/, '').split(/[・、,\/]/).map(function (part) {
    return part.trim();
  }).filter(function (part) {
    return part;
  });
  if (parts.length === 0) return ['', ''];
  const first = parts[0];
  const second = parts[1] || '';
  return [first, second];
}

function cwGreetingRows(list) {
  if (!Array.isArray(list)) return [];
  return list.map(function (item) {
    return [item.role || '', item.name || '', item.themeTitle || '', item.message || '', item.profileNote || '', item.logoUrl || ''];
  });
}

function cwAnnouncementRows(list) {
  if (!Array.isArray(list)) return [];
  return list.map(function (item) {
    return [item.timestamp || '', item.category || '', item.title || '', item.content || '', item.isPinned ? 'TRUE' : ''];
  });
}

function cwProjectRows(list) {
  if (!Array.isArray(list)) return [];
  return list.map(function (item) {
    const description = [item.timeSlot ? '時間: ' + item.timeSlot : '', item.fullDetails || item.description || '']
      .filter(function (part) {
        return part;
      })
      .join('\n');
    return [
      cwClassCode(item.classNumber || String(item.id || '').replace('p-', '')) || '',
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
      cwRelativePath(item.imageUrl, '/classposter/'),
      cwRelativePath(item.posterPdf, '/classposter/'),
      item.building || '',
      item.floor || '',
      item.location || ''
    ];
  });
}

function cwStageRows(list) {
  if (!Array.isArray(list)) return [];
  return list.map(function (item) {
    return [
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
      cwStageRowsImage(item.posterImage || item.image),
      item.isImportant ? 'TRUE' : '',
      item.published === false ? 'FALSE' : 'TRUE'
    ];
  });
}

function cwStageRowsImage(value) {
  const text = String(value || '').trim();
  if (!text) return '';
  const index = text.indexOf('/stageposter/');
  if (index >= 0) return text.slice(index + 1);
  return cwRelativePath(text, '/SGfes/');
}

function cwSpecialRows(list) {
  if (!Array.isArray(list)) return [];
  return list.map(function (item) {
    return [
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
    ];
  });
}

function cwFaqRows(list) {
  if (!Array.isArray(list)) return [];
  return list.map(function (item) {
    return [
      item.category || '',
      item.question || '',
      item.answer || '',
      item.questionEn || '',
      item.answerEn || '',
      item.tag || ''
    ];
  });
}

function cwYearSettingsRows(content) {
  const year = cwYearOf(content.dates || content.festivalTitle || '') || '';
  const texts = content.siteTexts || {};
  const defaults = [
    ['年度表示', year ? year + '年度' : '', 'ヘッダー・ホーム・目次に出す年度'],
    ['タイムテーブル 1日目の表示', '', '例: 1日目 9/18(金)'],
    ['タイムテーブル 2日目の表示', '', '例: 2日目 9/19(土)'],
    ['タイムテーブル 両日の表示', '', '例: 全日程'],
    ['校内ツアーの日付表示', '', '例: 文化祭2日目・9/19'],
    ['同窓会企画の日付表示', year ? year + '年9月19日(土)' : '', '例: 2027年9月19日(土)'],
    ['スタンプラリーの日付表示', '', '例: 9月19日（2日目）'],
    ['共有文の文化祭名', year ? '清教学園 文化祭 SGfes ' + year : '', '共有文や投稿に使う文化祭名']
  ];
  return defaults.map(function (item) {
    const key = CW_YEAR_KEYS[item[0]] || item[0];
    const custom = texts[key];
    return [item[0], custom !== undefined && custom !== null ? String(custom) : item[1], item[2]];
  });
}

function cwSeedYearSettings(book, content) {
  const sheet = book.getSheetByName(CW_TABS.yearSettings);
  if (!sheet || sheet.getLastRow() > 1) return;
  const rows = cwYearSettingsRows(content);
  sheet.getRange(2, 1, rows.length, 3).setValues(rows);
}

function cwSeedSpecial(book, content) {
  const sheet = book.getSheetByName(CW_TABS.special);
  if (!sheet || sheet.getLastRow() > 1) return;
  const rows = cwSpecialRows(content.specialEvents);
  if (rows.length === 0) return;
  sheet.getRange(2, 1, rows.length, CW_HEADERS.special.length).setValues(rows);
}

function cwSeedFaq(book, content) {
  const sheet = book.getSheetByName(CW_TABS.faq);
  if (!sheet || sheet.getLastRow() > 1) return;
  const rows = cwFaqRows(content.faq);
  if (rows.length === 0) return;
  sheet.getRange(2, 1, rows.length, CW_HEADERS.faq.length).setValues(rows);
}

function cwReadYearSettings(book) {
  const rows = cwReadSheet(book, CW_TABS.yearSettings);
  const values = {};
  rows.forEach(function (row) {
    if (!row[0] || !row[1]) return;
    const key = CW_YEAR_KEYS[row[0]] || row[0];
    values[key] = row[1];
  });
  return values;
}

function cwSeedSettings(book, content) {
  const sheet = book.getSheetByName(CW_TABS.settings);
  if (!sheet || sheet.getLastRow() > 1) return;
  const rows = cwSettingsRows(content);
  sheet.getRange(2, 1, rows.length, 3).setValues(rows);
}

function cwSeedGreetings(book, content) {
  const sheet = book.getSheetByName(CW_TABS.greetings);
  if (!sheet || sheet.getLastRow() > 1) return;
  const rows = cwGreetingRows(content.greetings);
  if (rows.length === 0) return;
  sheet.getRange(2, 1, rows.length, CW_HEADERS.greetings.length).setValues(rows);
}

function cwSeedAnnouncements(book, content) {
  const sheet = book.getSheetByName(CW_TABS.announcements);
  if (!sheet || sheet.getLastRow() > 1) return;
  const rows = cwAnnouncementRows(content.announcements);
  if (rows.length === 0) return;
  sheet.getRange(2, 1, rows.length, CW_HEADERS.announcements.length).setValues(rows);
}

function cwSeedProjects(book, content) {
  const sheet = book.getSheetByName(CW_TABS.projects);
  if (!sheet || sheet.getLastRow() > 1) return;
  const rows = cwProjectRows(content.projects);
  if (rows.length === 0) return;
  sheet.getRange(2, 1, rows.length, CW_HEADERS.projects.length).setValues(rows);
}

function cwSeedStage(book, content) {
  const sheet = book.getSheetByName(CW_TABS.stage);
  if (!sheet || sheet.getLastRow() > 1) return;
  const rows = cwStageRows(content.schedules);
  if (rows.length === 0) return;
  sheet.getRange(2, 1, rows.length, CW_HEADERS.stage.length).setValues(rows);
}

function cwReadSheet(book, name) {
  const sheet = book.getSheetByName(name);
  if (!sheet) return [];
  const values = sheet.getDataRange().getDisplayValues();
  const rows = [];
  for (let i = 1; i < values.length; i++) {
    const row = values[i].map(function (cell) {
      return String(cell === null || cell === undefined ? '' : cell).trim();
    });
    const hasContent = row.some(function (cell) {
      return cell !== '';
    });
    if (hasContent) {
      rows.push(row);
    }
  }
  return rows;
}

function cwReadSettings(book) {
  const rows = cwReadSheet(book, CW_TABS.settings);
  const settings = {};
  rows.forEach(function (row) {
    if (!row[0]) return;
    settings[row[0]] = row[1] || '';
  });
  return settings;
}

function cwReadGreetings(book) {
  return cwReadSheet(book, CW_TABS.greetings)
    .filter(function (row) {
      return row[0] && row[1] && row[3];
    })
    .map(function (row) {
      const greeting = {
        id: cwId('greet-', row[0] + '|' + row[1]),
        role: row[0],
        name: row[1],
        themeTitle: row[2] || '',
        message: row[3]
      };
      if (row[4]) greeting.profileNote = row[4];
      if (row[5]) greeting.logoUrl = row[5];
      return greeting;
    });
}

function cwReadAnnouncements(book) {
  return cwReadSheet(book, CW_TABS.announcements)
    .filter(function (row) {
      return row[0] && row[2];
    })
    .map(function (row) {
      const announcement = {
        id: cwId('ann-', row[0] + '|' + row[2]),
        timestamp: row[0],
        category: cwAnnouncementCategory(row[1]),
        title: row[2],
        content: row[3] || ''
      };
      if (cwBool(row[4], false)) announcement.isPinned = true;
      return announcement;
    });
}

function cwReadProjects(book) {
  const seen = {};
  return cwReadSheet(book, CW_TABS.projects)
    .map(function (row) {
      const code = cwClassCode(row[0]);
      if (!code || seen[code]) return null;
      const title = row[1];
      if (!title) return null;
      seen[code] = true;

      const parsed = cwSplitDescription(row[5] || '');
      const ticketText = row[9] || '';
      const location = row[18] || parsed.location || '';
      const building = row[16] || cwBuildingOf(location, code);
      const floor = row[17] || cwFloorOf(location);
      const highlights = [row[11], row[12], row[13]].filter(function (value) {
        return value;
      });

      const project = {
        id: 'p-' + code.toLowerCase(),
        grade: code.charAt(0) + '年',
        classNumber: code.charAt(0) + '年' + code.charAt(1) + '組',
        title: title,
        catchphrase: row[2] || '',
        category: cwProjectCategory(row[3]),
        rawCategory: row[3] || '',
        location: location,
        building: building,
        floor: floor,
        description: parsed.summary || row[5] || '',
        fullDetails: row[5] || '',
        highlights: highlights,
        duration: row[6] || '',
        capacity: row[7] || '',
        organizer: row[4] || '',
        timeSlot: parsed.time,
        menuPrice: row[10] || '',
        ticketText: ticketText,
        rules: cwSplitList(row[8]),
        congestion: {
          level: 'smooth',
          waitTimeMinutes: 0,
          ticketRequired: cwTicketRequired(ticketText)
        }
      };

      const image = row[14] ? cwProjectAssetPath(row[14], code, 'image', '/classposter/') : '';
      const pdf = row[15] ? cwProjectAssetPath(row[15], code, 'pdf', '/classposter/') : '';
      if (image) project.imageUrl = image;
      if (pdf) project.posterPdf = pdf;
      return project;
    })
    .filter(function (project) {
      return project !== null;
    });
}

function cwReadStage(book, settings) {
  return cwReadSheet(book, CW_TABS.stage)
    .map(function (row) {
      const title = row[3];
      if (!title) return null;
      const day = cwDay(row[0], settings);
      const startTime = cwTime(row[1]);
      const endTime = cwTime(row[2]);
      const performer = row[4] || title;
      const event = {
        id: cwId('sch-', day + '|' + startTime + '|' + title),
        day: day,
        startTime: startTime,
        endTime: endTime,
        title: title,
        performer: performer,
        performerType: cwPerformerType(row[5]),
        venue: row[6] || '',
        stagePosition: row[7] || '',
        category: cwStageCategory(row[8]),
        description: row[9] || '',
        published: cwBool(row[12], true)
      };
      if (event.venue) {
        event.locationDetail = event.stagePosition ? event.venue + '（' + event.stagePosition + '）' : event.venue;
      }
      const image = row[10] ? cwStageImagePath(row[10]) : '';
      if (image) {
        event.image = image;
        event.posterImage = image;
        event.posterFile = image.split('/').pop();
        event.needsPoster = true;
      }
      if (cwBool(row[11], false)) {
        event.isImportant = true;
      }
      const duration = cwDuration(startTime, endTime);
      if (duration) {
        event.duration = duration;
        event.experienceTime = startTime + '〜' + endTime;
      }
      return event;
    })
    .filter(function (event) {
      return event !== null;
    });
}

function cwReadSpecial(book) {
  return cwReadSheet(book, CW_TABS.special)
    .filter(function (row) {
      return row[0] && row[1];
    })
    .map(function (row) {
      const kind = row[0];
      const item = {
        id: cwId('sp-', kind + '|' + row[1]),
        kind: kind,
        key: CW_SPECIAL_KINDS[kind] || kind,
        title: row[1],
        date: row[2] || '',
        startTime: cwTime(row[3]),
        endTime: cwTime(row[4]),
        location: row[5] || '',
        organizer: row[6] || '',
        audience: row[7] || '',
        body: row[8] || ''
      };
      if (row[9]) item.note = row[9];
      return item;
    });
}

function cwReadFaq(book) {
  return cwReadSheet(book, CW_TABS.faq)
    .filter(function (row) {
      return row[1] && row[2];
    })
    .map(function (row) {
      return {
        id: cwId('faq-', row[0] + '|' + row[1]),
        category: row[0] || '一般',
        question: row[1],
        answer: row[2],
        questionEn: row[3] || '',
        answerEn: row[4] || '',
        tag: row[5] || ''
      };
    });
}

function cwSplitDescription(text) {
  if (!text) return { summary: '', location: '', time: '' };
  const lines = text.split(/\r?\n/);
  const summaryLines = [];
  let location = '';
  let time = '';
  lines.forEach(function (line) {
    const trimmed = line.trim();
    if (!trimmed) return;
    if (/^(会場|場所|教室)\s*[:：]/.test(trimmed)) {
      location = trimmed.replace(/^(会場|場所|教室)\s*[:：]\s*/, '');
      return;
    }
    if (/^(時間|開催時間|営業時間)\s*[:：]/.test(trimmed)) {
      time = trimmed.replace(/^(時間|開催時間|営業時間)\s*[:：]\s*/, '');
      return;
    }
    summaryLines.push(trimmed);
  });
  return { summary: summaryLines.join('\n'), location: location, time: time };
}

function cwSplitList(text) {
  if (!text) return [];
  return text
    .split(/\r?\n|、/)
    .map(function (item) {
      return item.trim().replace(/^[・\-*]\s*/, '');
    })
    .filter(function (item) {
      return item.length > 0;
    });
}

function cwClassCode(value) {
  const raw = String(value || '').replace(/[Ａ-Ｚａ-ｚ０-９]/g, function (char) {
    return String.fromCharCode(char.charCodeAt(0) - 0xfee0);
  });
  const direct = raw.replace(/[\s\-_]/g, '').toUpperCase().match(/^([12])([A-Z])$/);
  if (direct) return direct[1] + direct[2];
  const japanese = raw.replace(/\s+/g, '').match(/^([12])年([A-Za-z])組?/);
  if (japanese) return japanese[1] + japanese[2].toUpperCase();
  return '';
}

function cwBuildingOf(location, code) {
  for (let i = 0; i < CW_BUILDINGS.length; i++) {
    if (location.indexOf(CW_BUILDINGS[i]) >= 0) return CW_BUILDINGS[i];
  }
  if (code.charAt(0) === '1') return 'C棟';
  if (code.charAt(0) === '2') return 'M棟';
  return '本館';
}

function cwFloorOf(location) {
  const match = String(location || '').match(/(B?\d)F/i);
  return match ? match[1].toUpperCase() + 'F' : '';
}

function cwTicketRequired(text) {
  const value = String(text || '').trim();
  if (!value) return false;
  if (value.indexOf('なし') >= 0 || value.indexOf('不要') >= 0) return false;
  if (value.toLowerCase() === 'no') return false;
  return value.indexOf('あり') >= 0 || value.indexOf('要') >= 0 || value.toLowerCase() === 'yes';
}

function cwProjectCategory(raw) {
  const text = String(raw || '');
  if (text.indexOf('カフェ') >= 0 || text.indexOf('飲食') >= 0 || text.indexOf('喫茶') >= 0) return 'カフェ・飲食';
  if (text.indexOf('縁日') >= 0 || text.indexOf('ゲーム') >= 0 || text.indexOf('祭り') >= 0) return '縁日・ゲーム';
  if (
    text.indexOf('ホラー') >= 0 ||
    text.indexOf('お化け屋敷') >= 0 ||
    text.indexOf('脱出') >= 0 ||
    text.indexOf('アトラクション') >= 0 ||
    text.indexOf('体験') >= 0 ||
    text.indexOf('謎解き') >= 0
  ) {
    return 'アトラクション・体験';
  }
  if (text.indexOf('展示') >= 0 || text.indexOf('研究') >= 0) return '展示・研究';
  if (text.indexOf('演劇') >= 0 || text.indexOf('劇') >= 0) return '演劇・劇';
  if (text.indexOf('ステージ') >= 0 || text.indexOf('音楽') >= 0) return 'ステージ・音楽';
  if (text.indexOf('進路') >= 0 || text.indexOf('特別') >= 0) return '特別企画・進路';
  return 'アトラクション・体験';
}

function cwAnnouncementCategory(raw) {
  const text = String(raw || '');
  if (text.indexOf('重要') >= 0 || text.indexOf('緊急') >= 0) return '重要';
  if (text.indexOf('混雑') >= 0) return '混雑情報';
  if (text.indexOf('変更') >= 0 || text.indexOf('中止') >= 0) return 'プログラム変更';
  return '一般案内';
}

function cwDay(raw, settings) {
  const text = String(raw || '').replace(/\s+/g, '');
  if (text.indexOf('両日') >= 0) return '両日';
  if (text.indexOf('Day2') >= 0 || text.indexOf('2日目') >= 0 || text.indexOf('二日目') >= 0) return 'Day2';
  if (text.indexOf('Day1') >= 0 || text.indexOf('1日目') >= 0 || text.indexOf('初日') >= 0) return 'Day1';
  const opts = settings || {};
  if (text === '9/18' || text === '9月18日' || cwDateMatches(text, opts['Day1日付'])) return 'Day1';
  if (text === '9/19' || text === '9月19日' || cwDateMatches(text, opts['Day2日付'])) return 'Day2';
  return 'Day1';
}

function cwDateMatches(text, value) {
  const match = String(value || '').match(/(\d{1,2})\D+(\d{1,2})/);
  if (!match) return false;
  const month = Number(match[1]);
  const day = Number(match[2]);
  return (
    text.indexOf(month + '/' + day) === 0 ||
    text.indexOf(month + '月' + day + '日') === 0 ||
    text === month + '-' + day
  );
}

function cwTime(raw) {
  const match = String(raw || '').match(/(\d{1,2})\s*[:：]\s*(\d{2})/);
  if (!match) return '';
  return ('0' + match[1]).slice(-2) + ':' + match[2];
}

function cwDuration(start, end) {
  if (!start || !end) return '';
  const startMinutes = Number(start.slice(0, 2)) * 60 + Number(start.slice(3, 5));
  const endMinutes = Number(end.slice(0, 2)) * 60 + Number(end.slice(3, 5));
  const diff = endMinutes - startMinutes;
  if (!isFinite(diff) || diff <= 0) return '';
  return diff + '分';
}

function cwPerformerType(raw) {
  const text = String(raw || '').trim();
  return text || '一般';
}

function cwStageCategory(raw) {
  const text = String(raw || '').trim();
  return text || 'ステージ';
}

function cwBool(value, fallback) {
  const text = String(value === null || value === undefined ? '' : value).trim().toLowerCase();
  if (!text) return fallback;
  if (['true', 'はい', 'する', '○', '◯', '1', 'on', '公開'].indexOf(text) >= 0) return true;
  if (['false', 'いいえ', 'しない', '×', '0', 'off', '非公開'].indexOf(text) >= 0) return false;
  return fallback;
}

function cwAssetPath(value, base) {
  const text = String(value || '').trim();
  if (!text) return '';
  if (text.charAt(0) === '/' || text.indexOf('http') === 0) return text;
  return base + text;
}

function cwRelativePath(value, base) {
  const text = String(value || '').trim();
  if (!text) return '';
  const index = text.indexOf(base);
  if (index >= 0) return text.slice(index + base.length);
  return text;
}

function cwYearOf(text) {
  const match = String(text || '').match(/(20\d{2})/);
  return match ? Number(match[1]) : '';
}

function cwId(prefix, text) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, text, Utilities.Charset.UTF_8);
  let hex = '';
  for (let i = 0; i < 6; i++) {
    const value = (bytes[i] + 256) % 256;
    hex += ('0' + value.toString(16)).slice(-2);
  }
  return prefix + hex;
}
