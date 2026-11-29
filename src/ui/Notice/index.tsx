import { FC, useEffect } from "react";
import { useSnapshot } from "valtio";
import { dismissNotice, interaction } from "../../store/interaction";
import "./index.scss";

const NOTICE_TIMEOUT_MS = 2500;

const Notice: FC = () => {
  const { notice } = useSnapshot(interaction);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => dismissNotice(notice.id), NOTICE_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [notice]);

  if (!notice) return null;
  return (
    <div className="notice" role="status" key={notice.id}>
      {notice.text}
    </div>
  );
};

export default Notice;
