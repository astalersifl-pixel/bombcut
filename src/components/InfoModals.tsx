import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
}

export function RulesModal({ open, onClose }: ModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rules-title"
    >
      <div className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-xl border border-white/12 bg-[#161D24] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <h2 id="rules-title" className="font-display text-xl font-bold text-slate-100">
            ボム処理のルール
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-10 min-w-10 flex items-center justify-center rounded-lg text-slate-400 hover:bg-white/5 hover:text-white transition-colors"
            aria-label="閉じる"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-5 space-y-5 text-sm leading-relaxed text-slate-300">
          <section>
            <h3 className="font-semibold text-amber-300 mb-1.5">1. 陣営と勝利条件</h3>
            <ul className="list-disc pl-5 space-y-1">
              <li>参加者のうち <strong>1人がボマー</strong>、それ以外全員が <strong>ポリス</strong> になります。</li>
              <li><strong>ポリスの勝利条件</strong>：設定された解除コード（初期値：参加人数本）をすべて切る。</li>
              <li><strong>ボマーの勝利条件</strong>：起爆コードを <strong>2回</strong> 切る。</li>
            </ul>
          </section>

          <section>
            <h3 className="font-semibold text-amber-300 mb-1.5">2. 爆弾の配分と特殊ルール</h3>
            <ul className="list-disc pl-5 space-y-1">
              <li>各プレイヤーに <strong>5個</strong>、テーブル中央に <strong>5個（固定）</strong> の爆弾を配置します。</li>
              <li>解除コード・起爆コードの本数はロビーでホストが変更できます。</li>
              <li><strong>特殊ルール（アリ/ナシ選択可）</strong>：
                <ul className="list-disc pl-5 mt-1 space-y-0.5 text-slate-400">
                  <li>解除コードが半分以上切られたとき、起爆コードを1本追加（1試合に1回のみ）。</li>
                  <li>最初に起爆コードが切られたとき、ボマーが誰か全員に公開。</li>
                </ul>
              </li>
              <li>自分の手持ちの爆弾の中身は、いつでも自分だけで確認できます。</li>
            </ul>
          </section>

          <section>
            <h3 className="font-semibold text-amber-300 mb-1.5">3. 手番でできること</h3>
            <p className="mb-2">順番はランダムでスタートし、自分の手番では次のどちらかを行います。</p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong>他プレイヤーの爆弾を1つ切る</strong>：他のプレイヤーを1人選び、持っている爆弾から1つ選んでコードを切ります。
              </li>
              <li>
                <strong>中央の爆弾と交換する</strong>：自分の手持ちの爆弾が<strong>すべてダミーコードの時のみ</strong>、自分の爆弾1つと中央の伏せ爆弾1つを入れ替えて手番を終えられます。
              </li>
            </ul>
          </section>

          <section>
            <h3 className="font-semibold text-amber-300 mb-1.5">4. 切ったコードの効果</h3>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong>ダミーコード</strong>：そのまま切断され、次のプレイヤーへ。<strong>連続で人数分（一周）ダミーコードが切られると</strong>、解除コード切断時と同じ処理を行います。
              </li>
              <li>
                <strong>解除コード</strong>：公開後、<strong>次の配置数をプレイヤー・中央とも1個ずつ減らして</strong>（例：5個→4個）未公開爆弾を再シャッフルします。足りない場合はダミーコードで調整します。
              </li>
              <li>
                <strong>起爆コード</strong>：1本目の場合は公開して、<strong>個数は変えずに</strong>再シャッフルします（足りない場合はダミーで調整）。2本目が切られた瞬間にボマーの勝利となります。
              </li>
            </ul>
          </section>
        </div>

        <div className="mt-6 flex justify-end border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-lg bg-amber-500 text-slate-950 font-semibold text-sm hover:bg-amber-400 transition-colors whitespace-nowrap"
          >
            閉じる
          </button>
        </div>
      </div>
    </div>
  );
}
