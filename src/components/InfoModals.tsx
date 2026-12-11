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
              <li><strong>ポリスの勝利条件</strong>：解除コード（参加人数 - 1 本）をすべて切る。</li>
              <li><strong>ボマーの勝利条件</strong>：起爆コード（2本）を2回切る。</li>
            </ul>
          </section>

          <section>
            <h3 className="font-semibold text-amber-300 mb-1.5">2. 爆弾の配分</h3>
            <ul className="list-disc pl-5 space-y-1">
              <li>各プレイヤーに <strong>5個</strong>、テーブル中央に <strong>（参加人数 - 1）個</strong> の爆弾を配置します。</li>
              <li>全体の内訳：解除コード（人数 - 1 本）、起爆コード（2本）、ダミーコード（それ以外）。</li>
              <li>自分の手持ちの爆弾の中身は、いつでも自分だけで確認できます。</li>
            </ul>
          </section>

          <section>
            <h3 className="font-semibold text-amber-300 mb-1.5">3. 手番でできること</h3>
            <p className="mb-2">順番はランダムでスタートし、自分の手番では次のどちらか1つを行います。</p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong>他プレイヤーの爆弾を1つ切る</strong>：他のプレイヤーを1人選び、持っている爆弾から1つ選んでコードを切ります。
              </li>
              <li>
                <strong>中央の爆弾と交換する</strong>：自分の手持ちの爆弾1つと、中央の伏せられた爆弾1つを入れ替えて手番を終えます。
              </li>
            </ul>
          </section>

          <section>
            <h3 className="font-semibold text-amber-300 mb-1.5">4. 切ったコードの効果</h3>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong>ダミーコード</strong>：そのまま切断され、次のプレイヤーの手番になります。
              </li>
              <li>
                <strong>解除コード</strong>：中央の爆弾と1つ入れ替えた後、公開済みの解除/起爆コード以外の未公開爆弾をすべてシャッフルし、全員が同じ数になるよう配り直します（余りは中央へ）。その後、次のプレイヤーへ。
              </li>
              <li>
                <strong>起爆コード</strong>：1本目の場合は中央に公開して同様に未公開爆弾をすべてシャッフルして配り直し、次のプレイヤーへ。2本目が切られた瞬間にボマーの勝利となります。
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

export function DeployModal({ open, onClose }: ModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="deploy-title"
    >
      <div className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-xl border border-white/12 bg-[#161D24] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <h2 id="deploy-title" className="font-display text-xl font-bold text-slate-100">
            GitHub ＋ Render で友達と遊ぶ手順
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

        <div className="mt-5 space-y-4 text-sm leading-relaxed text-slate-300">
          <p>
            このアプリは Express + Socket.IO のフルスタック構成（<code className="font-mono text-amber-300">render.yaml</code> 同梱）のため、GitHub にプッシュするだけで Render の無料プランで公開できます。
          </p>

          <ol className="list-decimal pl-5 space-y-3">
            <li>
              <strong>GitHub にリポジトリを作成してプッシュ</strong>
              <p className="text-slate-400 mt-0.5">
                このプロジェクト一式を GitHub の新しいリポジトリにアップロードします。
              </p>
            </li>
            <li>
              <strong>Render で Web Service を作成</strong>
              <p className="text-slate-400 mt-0.5">
                Render にログインし、<strong>New + → Web Service</strong>（または <strong>Blueprint</strong>）から GitHub リポジトリを選択します。
              </p>
            </li>
            <li>
              <strong>ビルド・起動設定を確認</strong>
              <div className="mt-1.5 rounded-lg border border-white/10 bg-[#0F1419] p-3 font-mono text-xs text-slate-200 space-y-1">
                <div>Build Command: npm install --include=dev && npm run build</div>
                <div>Start Command: npm start</div>
                <div>Env Var: NODE_VERSION = 22.14.0</div>
              </div>
            </li>
            <li>
              <strong>発行された URL を友達に共有</strong>
              <p className="text-slate-400 mt-0.5">
                デプロイ完了後、ルームを作って「招待URLをコピー」からリンクを送れば、友達のスマホやPCからそのままリアルタイム参加できます。
              </p>
            </li>
          </ol>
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
