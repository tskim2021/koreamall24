import { useMemo, useState } from "react";
import { Bell, Send } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { trpc } from "@/lib/trpc";

type AdminUser = {
  id: number;
  email?: string | null;
  nameKanji?: string | null;
  nameHiragana?: string | null;
  nickname?: string | null;
};

export default function AdminPushPanel({ users }: { users: AdminUser[] }) {
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [link, setLink] = useState("");
  const sendPush = trpc.push.adminSend.useMutation({
    onSuccess: (result) => {
      if (result.pushError) {
        toast.warning(`앱 내 알림은 저장됐지만 ${result.pushError}`);
      } else {
        toast.success(`${result.userCount}명에게 알림을 저장하고 ${result.pushSent}대에 푸시를 전송했습니다.`);
      }
      setSelectedIds([]);
      setTitle("");
      setMessage("");
      setLink("");
    },
    onError: (error) => toast.error(error.message || "푸시 발송에 실패했습니다."),
  });

  const allSelected = users.length > 0 && selectedIds.length === users.length;
  const selectedCount = selectedIds.length;
  const sortedUsers = useMemo(() => users.slice().sort((a, b) => (a.id ?? 0) - (b.id ?? 0)), [users]);

  const toggleAll = () => setSelectedIds(allSelected ? [] : sortedUsers.map(user => user.id));
  const toggleUser = (id: number) => {
    setSelectedIds(current => current.includes(id) ? current.filter(value => value !== id) : [...current, id]);
  };

  const submit = () => {
    if (selectedCount === 0) return toast.error("수신자를 한 명 이상 선택하세요.");
    if (!title.trim() || !message.trim()) return toast.error("제목과 내용을 입력하세요.");
    sendPush.mutate({ userIds: selectedIds, title: title.trim(), message: message.trim(), link: link.trim() || undefined });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Bell className="h-7 w-7 text-pink-600" />
        <div>
          <h2 className="text-3xl font-bold">プッシュ通知</h2>
          <p className="text-sm text-gray-500">고객을 선택해 앱 푸시와 앱 내 알림을 함께 보냅니다.</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(320px,420px)]">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>受信者を選択 ({selectedCount}/{sortedUsers.length})</CardTitle>
            <Button type="button" variant="outline" size="sm" onClick={toggleAll}>
              {allSelected ? "全て解除" : "全て選択"}
            </Button>
          </CardHeader>
          <CardContent>
            <div className="max-h-[520px] space-y-2 overflow-y-auto rounded-lg border p-3">
              {sortedUsers.map(user => {
                const label = user.nameKanji || user.nickname || user.nameHiragana || user.email || `#${user.id}`;
                return (
                  <label key={user.id} className="flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 hover:bg-gray-50">
                    <input type="checkbox" checked={selectedIds.includes(user.id)} onChange={() => toggleUser(user.id)} className="h-4 w-4 accent-pink-600" />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{label}</span>
                    <span className="truncate text-xs text-gray-500">{user.email || `#${user.id}`}</span>
                  </label>
                );
              })}
              {sortedUsers.length === 0 && <p className="p-4 text-sm text-gray-500">고객 목록이 없습니다.</p>}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>メッセージ</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <Input value={title} onChange={event => setTitle(event.target.value)} placeholder="알림 제목" maxLength={200} />
            <Textarea value={message} onChange={event => setMessage(event.target.value)} placeholder="알림 내용을 입력하세요" rows={7} maxLength={2000} />
            <Input value={link} onChange={event => setLink(event.target.value)} placeholder="이동 경로 (선택, 예: /mypage/notifications)" maxLength={500} />
            <Button type="button" className="w-full gap-2 bg-pink-600 hover:bg-pink-700" disabled={sendPush.isPending} onClick={submit}>
              <Send className="h-4 w-4" />
              {sendPush.isPending ? "발송 중..." : "選択したユーザーに送信"}
            </Button>
            <p className="text-xs leading-5 text-gray-500">푸시 토큰이 없는 사용자는 앱 내 알림으로 저장됩니다. 앱에서 알림 권한을 허용한 기기만 푸시를 받습니다.</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
