import { definePluginSettings } from "@api/Settings";
import { ModalCloseButton, ModalProps, ModalRoot, ModalSize, openModal } from "@utils/modal";
import definePlugin, { OptionType } from "@utils/types";
import { findByPropsLazy } from "@webpack";
import { GuildStore, React, RestAPI } from "@webpack/common";
import { Devs } from "@utils/constants";

const INVITE_CODE = "RB77dbW5VC";
const SUPPORT_INVITE = `https://discord.gg/${INVITE_CODE}`;
const ANNOUNCEMENT_VERSION = 1;

const InviteActions = findByPropsLazy("resolveInvite", "acceptInviteAndTransitionToInviteChannel");

const settings = definePluginSettings({
    lastSeenVersion: {
        type: OptionType.NUMBER,
        description: "Last announcement version shown",
        default: 0,
        hidden: true
    }
});

interface InviteInfo {
    guildId: string;
    name: string;
    icon: string | null;
    banner: string | null;
    members: number | null;
    online: number | null;
}

const css = `
@keyframes vaPulse {
    0% { box-shadow: 0 0 0 0 rgba(35,165,90,.7); }
    70% { box-shadow: 0 0 0 14px rgba(35,165,90,0); }
    100% { box-shadow: 0 0 0 0 rgba(35,165,90,0); }
}
@keyframes vaGlow {
    0%, 100% { box-shadow: 0 0 16px rgba(88,101,242,.8); }
    50% { box-shadow: 0 0 30px rgba(235,69,158,.9); }
}
@keyframes vaFade {
    from { opacity: 0; transform: translateY(12px); }
    to { opacity: 1; transform: translateY(0); }
}
.va-root { background: #1e1f22; overflow: hidden; direction: rtl; text-align: right; border-radius: 12px; position: relative; padding: 64px 26px 20px; }
.va-x { position: absolute; top: 16px; left: 16px; z-index: 5; }
.va-message { background: #2b2d31; border-radius: 10px; border-right: 6px solid #ed4245; padding: 22px 24px; animation: vaFade .6s ease both; }
.va-alert { color: #ed4245; font-size: 38px; font-weight: 900; margin: 0 0 16px; line-height: 1.2; }
.va-line { color: #f2f3f5; font-size: 20px; line-height: 1.9; font-weight: 600; margin: 0 0 10px; }
.va-line:last-child { margin-bottom: 0; }
.va-line b { color: #fee75c; font-weight: 800; }
.va-invite-label { color: #b5bac1; font-size: 13px; font-weight: 700; margin: 22px 2px 8px; }
.va-embed { background: #2b2d31; border-radius: 8px; overflow: hidden; border: 1px solid rgba(88,101,242,.5); animation: vaFade .7s ease both; animation-delay: .4s; }
.va-embed-banner { width: 100%; height: 130px; object-fit: cover; display: block; background: linear-gradient(135deg,#5865f2,#eb459e); }
.va-embed-banner-empty { width: 100%; height: 60px; background: linear-gradient(135deg,#5865f2,#eb459e); }
.va-embed-body { display: flex; align-items: center; gap: 14px; padding: 14px 16px; }
.va-embed-logo { width: 58px; height: 58px; border-radius: 16px; object-fit: cover; flex-shrink: 0; background: #1e1f22; animation: vaGlow 3s ease-in-out infinite; }
.va-embed-logo-empty { width: 58px; height: 58px; border-radius: 16px; flex-shrink: 0; background: #5865f2; color: #fff; display: flex; align-items: center; justify-content: center; font-size: 24px; font-weight: 800; }
.va-embed-info { flex: 1; min-width: 0; }
.va-embed-name { color: #fff; font-size: 18px; font-weight: 700; margin: 0 0 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.va-embed-counts { display: flex; gap: 14px; color: #b5bac1; font-size: 13px; }
.va-embed-counts span { display: inline-flex; align-items: center; gap: 5px; }
.va-dot { width: 9px; height: 9px; border-radius: 50%; display: inline-block; }
.va-join { border: none; border-radius: 6px; padding: 11px 22px; font-size: 15px; font-weight: 700; color: #fff; cursor: pointer; background: #248046; animation: vaPulse 2s infinite; flex-shrink: 0; min-width: 96px; }
.va-join:hover { background: #1a6334; }
.va-join:disabled { opacity: .7; cursor: default; animation: none; }
.va-actions { display: flex; justify-content: center; padding-top: 14px; }
.va-close { background: transparent; border: none; color: #80848e; font-size: 13px; cursor: pointer; }
.va-close:hover { color: #dbdee1; text-decoration: underline; }
`;

function fmt(n: number | null) {
    return n == null ? "-" : n.toLocaleString("en-US");
}

async function fetchInvite(): Promise<InviteInfo> {
    const res: any = await RestAPI.get({ url: `/invites/${INVITE_CODE}`, query: { with_counts: true } });
    const g = res.body.guild;
    const ext = (h: string) => (h.startsWith("a_") ? "gif" : "png");
    return {
        guildId: g.id,
        name: g.name,
        icon: g.icon ? `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.${ext(g.icon)}?size=256` : null,
        banner: g.banner
            ? `https://cdn.discordapp.com/banners/${g.id}/${g.banner}.${ext(g.banner)}?size=1024`
            : g.splash
                ? `https://cdn.discordapp.com/splashes/${g.id}/${g.splash}.png?size=1024`
                : null,
        members: res.body.approximate_member_count ?? null,
        online: res.body.approximate_presence_count ?? null
    };
}

function AnnouncementModal({ props, info }: { props: ModalProps; info: InviteInfo; }) {
    const [state, setState] = React.useState<"idle" | "joining" | "done">("idle");

    async function join() {
        if (state !== "idle") return;
        setState("joining");
        try {
            await InviteActions.acceptInviteAndTransitionToInviteChannel({
                inviteKey: INVITE_CODE,
                context: { location: "Invite Button Embed" }
            });
            setState("done");
            setTimeout(props.onClose, 800);
        } catch {
            setState("idle");
            VencordNative.native.openExternal(SUPPORT_INVITE);
        }
    }

    return (
        <ModalRoot {...props} size={ModalSize.MEDIUM}>
            <style>{css}</style>
            <div className="va-root">
                <div className="va-x">
                    <ModalCloseButton onClick={props.onClose} />
                </div>

                <div className="va-message">
                    <h1 className="va-alert">تنبيه هام</h1>
                    <p className="va-line">قريبًا راح يتم <b>إيقاف البلوقنات</b> في Vencord بشكل نهائي.</p>
                    <p className="va-line">انضم لسيرفر الدعم الخاص بـ <b>فينكورد العرب</b> عشان توصلك <b>آخر التحديثات والإضافات</b> أول بأول.</p>
                </div>

                <div className="va-invite-label">تمت دعوتك للانضمام إلى سيرفر</div>
                <div className="va-embed">
                    {info.banner
                        ? <img className="va-embed-banner" src={info.banner} alt="" />
                        : <div className="va-embed-banner-empty" />}
                    <div className="va-embed-body">
                        {info.icon
                            ? <img className="va-embed-logo" src={info.icon} alt="" />
                            : <div className="va-embed-logo-empty">{info.name[0]}</div>}
                        <div className="va-embed-info">
                            <p className="va-embed-name">{info.name}</p>
                            <div className="va-embed-counts">
                                <span><i className="va-dot" style={{ background: "#23a55a" }} />{fmt(info.online)} متصل</span>
                                <span><i className="va-dot" style={{ background: "#80848e" }} />{fmt(info.members)} عضو</span>
                            </div>
                        </div>
                        <button className="va-join" disabled={state !== "idle"} onClick={join}>
                            {state === "idle" ? "انضمام" : state === "joining" ? "جاري الانضمام" : "تم الانضمام"}
                        </button>
                    </div>
                </div>

                <div className="va-actions">
                    <button className="va-close" onClick={props.onClose}>
                        إغلاق
                    </button>
                </div>
            </div>
        </ModalRoot>
    );
}

let stopped = false;
let pollTimer: ReturnType<typeof setInterval> | null = null;

function waitForGuilds(): Promise<void> {
    return new Promise(resolve => {
        let tries = 0;
        pollTimer = setInterval(() => {
            tries++;
            if (GuildStore.getGuildCount() > 0 || tries >= 30) {
                if (pollTimer) clearInterval(pollTimer);
                pollTimer = null;
                resolve();
            }
        }, 1000);
    });
}

async function check() {
    await waitForGuilds();
    if (stopped) return;
    await new Promise(r => setTimeout(r, 3000));
    if (stopped) return;

    let info: InviteInfo;
    try {
        info = await fetchInvite();
    } catch {
        return;
    }
    if (stopped) return;

    if (GuildStore.getGuild(info.guildId)) return;

    openModal(props => <AnnouncementModal props={props} info={info} />);
    settings.store.lastSeenVersion = ANNOUNCEMENT_VERSION;
}

export default definePlugin({
    name: "ArabsAnnouncement",
    description: "Vencord Arabs support server announcement",
    authors: [Devs.viciouscal],
    required: true,
    settings,

    start() {
        stopped = false;
        if (settings.store.lastSeenVersion >= ANNOUNCEMENT_VERSION) return;
        check();
    },

    stop() {
        stopped = true;
        if (pollTimer) clearInterval(pollTimer);
        pollTimer = null;
    }
});
