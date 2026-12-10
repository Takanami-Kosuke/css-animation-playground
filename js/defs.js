// 定数・選択肢・ツールチップ文言

export const TIMING_KEYWORDS = ['ease', 'linear', 'ease-in', 'ease-out', 'ease-in-out', 'step-start', 'step-end'];

// キーワードに相当する cubic-bezier 値（cubic-bezier 編集に切り替えたときの初期値）
export const KEYWORD_BEZIER = {
  'ease': [0.25, 0.1, 0.25, 1],
  'linear': [0, 0, 1, 1],
  'ease-in': [0.42, 0, 1, 1],
  'ease-out': [0, 0, 0.58, 1],
  'ease-in-out': [0.42, 0, 0.58, 1],
};

export const BEZIER_PRESETS = {
  'ease': [0.25, 0.1, 0.25, 1],
  'ease-in': [0.42, 0, 1, 1],
  'ease-out': [0, 0, 0.58, 1],
  'ease-in-out': [0.42, 0, 0.58, 1],
  'easeInSine': [0.12, 0, 0.39, 0],
  'easeOutSine': [0.61, 1, 0.88, 1],
  'easeInOutSine': [0.37, 0, 0.63, 1],
  'easeInCubic': [0.32, 0, 0.67, 0],
  'easeOutCubic': [0.33, 1, 0.68, 1],
  'easeInOutCubic': [0.65, 0, 0.35, 1],
  'easeInExpo': [0.7, 0, 0.84, 0],
  'easeOutExpo': [0.16, 1, 0.3, 1],
  'easeInBack': [0.36, 0, 0.66, -0.56],
  'easeOutBack': [0.34, 1.56, 0.64, 1],
  'easeInOutBack': [0.68, -0.6, 0.32, 1.6],
};

export const STEP_POSITIONS = ['jump-end', 'jump-start', 'jump-none', 'jump-both', 'start', 'end'];
export const DIRECTIONS = ['normal', 'reverse', 'alternate', 'alternate-reverse'];
export const FILL_MODES = ['none', 'forwards', 'backwards', 'both'];
export const PLAY_STATES = ['running', 'paused'];
export const COMPOSITIONS = ['replace', 'add', 'accumulate'];

// animation-name に使えない（ショートハンドで誤解釈される）語
export const RESERVED_NAMES = new Set([
  'none', 'initial', 'inherit', 'unset', 'revert', 'revert-layer', 'default', 'auto',
  'ease', 'linear', 'ease-in', 'ease-out', 'ease-in-out', 'step-start', 'step-end',
  'infinite', 'normal', 'reverse', 'alternate', 'alternate-reverse',
  'forwards', 'backwards', 'both', 'running', 'paused',
  'replace', 'add', 'accumulate',
]);

// キーフレーム内で GUI 編集できるプロパティ
// group: transform にまとめるものは 'transform'
export const KF_PROPS = [
  { key: 'perspective', initial: 'none', label: 'perspective()', group: 'transform', min: 100, max: 2000, step: 10, unit: 'px', def: 600,
    tip: '3D変形の奥行き。rotateY と組み合わせると立体的に見えます。transform の先頭に入ります' },
  { key: 'translateX', initial: '0px', label: 'translateX()', group: 'transform', min: -300, max: 300, step: 1, unit: 'px', def: 0,
    tip: '横方向の移動量（右がプラス）' },
  { key: 'translateY', initial: '0px', label: 'translateY()', group: 'transform', min: -300, max: 300, step: 1, unit: 'px', def: 0,
    tip: '縦方向の移動量（下がプラス）' },
  { key: 'scale', initial: '1', label: 'scale()', group: 'transform', min: 0, max: 3, step: 0.01, unit: '', def: 1,
    tip: '拡大・縮小の倍率。1 で等倍' },
  { key: 'rotate', initial: '0deg', label: 'rotate()', group: 'transform', min: -720, max: 720, step: 1, unit: 'deg', def: 0,
    tip: '平面上の回転角度（時計回りがプラス）' },
  { key: 'rotateY', initial: '0deg', label: 'rotateY()', group: 'transform', min: -360, max: 360, step: 1, unit: 'deg', def: 0,
    tip: 'Y軸（縦軸）まわりの3D回転。カードをめくるような動きになります' },
  { key: 'skewX', initial: '0deg', label: 'skewX()', group: 'transform', min: -60, max: 60, step: 1, unit: 'deg', def: 0,
    tip: '横方向の傾き（せん断）' },
  { key: 'skewY', initial: '0deg', label: 'skewY()', group: 'transform', min: -60, max: 60, step: 1, unit: 'deg', def: 0,
    tip: '縦方向の傾き（せん断）' },
  { key: 'opacity', initial: '1', label: 'opacity', min: 0, max: 1, step: 0.01, unit: '', def: 1,
    tip: '不透明度。0 で完全に透明、1 で不透明' },
  { key: 'backgroundColor', initial: 'transparent', label: 'background-color', type: 'color', def: '#ff6b6b',
    tip: '背景色。Text の形では文字の背景に色が付きます' },
  { key: 'borderRadius', initial: '0', label: 'border-radius', min: 0, max: 50, step: 1, unit: '%', def: 0,
    tip: '角の丸み。50% で円になります' },
  { key: 'blur', initial: '0px（filter: none）', label: 'filter: blur()', min: 0, max: 30, step: 0.5, unit: 'px', def: 0,
    tip: 'ぼかしの強さ' },
];

export const TIPS = {
  'animation-name': '使用する @keyframes の名前。右下の @keyframes ブロックの名前にもなります。名前は英字で始め、半角英数字・ハイフン・アンダースコアを使えます',
  'animation-duration': 'アニメーション1回分にかかる時間',
  'animation-timing-function': '進み方の緩急（イージング）。キーワード、cubic-bezier()（曲線をドラッグで編集）、steps()（コマ送り）から選べます',
  'animation-delay': '開始するまでの待ち時間。マイナスにすると、その分だけ進んだ途中の状態から始まります',
  'animation-iteration-count': '繰り返す回数。infinite で無限に繰り返します。0.5 のような小数も指定できます',
  'animation-direction': '再生の向き。reverse は逆再生、alternate は往復、alternate-reverse は逆向きから往復します',
  'animation-fill-mode': '再生前と再生後に、キーフレームのスタイルを残すかどうか。forwards は終了時の状態を維持し、backwards は待ち時間中に開始時の状態を適用します。both は両方です',
  'animation-play-state': 'running で再生中、paused で一時停止した状態になります',
  'animation-composition': '同じプロパティに元の値や他のアニメーションが重なったときの合成方法。replace は置き換え、add は加算（transform なら関数を後ろに足す）、accumulate は値そのものを足し合わせます。複数のアニメーションで同じプロパティを動かすと違いが分かります',
  'timing-type': 'timing-function の指定方法を選びます',
  'cubic-bezier': '2つの制御点 (x1, y1, x2, y2) で緩急の曲線を決めます。点をドラッグするか数値を入力してください。x は 0〜1 の範囲です。y を 0〜1 の範囲外にすると、行き過ぎて戻る動きになります',
  'bezier-preset': 'よく使われるイージング曲線を読み込みます',
  'steps': 'コマ送りのように段階的に変化させます。数字はコマ数、jump-* は変化するタイミングです',
  'keyframes': '@keyframes の中身です。% ごとにスタイルを設定し、その間をブラウザが補間します',
  'kf-name': '@keyframes の名前です。animation-name と同じ値で、どちらで変えても両方に反映されます。名前は英字で始め、半角英数字・ハイフン・アンダースコアを使えます',
  'kf-preset': '定番のキーフレームを読み込みます。今のキーフレームとアニメーション名は上書きされます',
  'kf-offset': 'このキーフレームの位置（0% が開始、100% が終了）',
  'kf-custom': 'GUI にないプロパティを自由に書けます。1行に1つずつ、セミコロンで区切って書いてください。例: box-shadow: 0 0 20px red;',
  'kf-add': '指定した % の位置にキーフレームを追加します。直前のキーフレームの内容がコピーされます',
  'anim-add': 'アニメーションを追加します。追加したアニメーションはカンマで区切られ、同時に適用されます',
  'anim-remove': '選択中のアニメーションを削除します',
};
