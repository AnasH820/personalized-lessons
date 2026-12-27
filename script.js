
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://nhrxgntomefpxtrlhsut.supabase.co";
const SUPABASE_KEY = "sb_publishable_fs52jziHLVGNuYw3twJz0w_IT3-kNVM";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const studentName = document.getElementById("studentName");
const welcome = document.getElementById("welcome");
const lessonsContainer = document.getElementById("lessons");
const lessonCount = document.getElementById("lessonCount");
const loading = document.getElementById("loading");
const errorElement = document.getElementById("error");
const errorMessage = document.getElementById("errorMessage");
const empty = document.getElementById("empty");
const retryButton = document.getElementById("retryButton");

const lessonsPage = document.getElementById("lessonsPage");
const videoPage = document.getElementById("videoPage");
const videoTitle = document.getElementById("videoTitle");
const videoDescription = document.getElementById("videoDescription");
const videoPlayerContainer = document.getElementById("videoPlayerContainer");
const videoPlayer = document.getElementById("videoPlayer");
const embedButton = document.getElementById("embedButton");
const originalButton = document.getElementById("originalButton");
const backToLessons = document.getElementById("backToLessons");
const videoError = document.getElementById("videoError");
const videoErrorOriginal = document.getElementById("videoErrorOriginal");

let loadedLessons = [];
let selectedLesson = null;

function setVisible(element, visible) {
    element.classList.toggle("hidden", !visible);
}

function showError(message) {
    setVisible(loading, false);
    setVisible(empty, false);
    setVisible(errorElement, true);
    errorMessage.textContent = message;
}

function getSafeUrl(value) {
    if (!value || typeof value !== "string") return null;

    try {
        const url = new URL(value.trim());

        if (url.protocol !== "https:" && url.protocol !== "http:") {
            return null;
        }

        return url;
    } catch {
        return null;
    }
}

function getGoogleDriveId(url) {
    if (url.hostname.toLowerCase() !== "drive.google.com") {
        return null;
    }

    const match = url.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);

    if (match) return match[1];

    const id = url.searchParams.get("id");

    return id && /^[a-zA-Z0-9_-]+$/.test(id) ? id : null;
}

function getTelegramInfo(url) {
    const hostname = url.hostname.toLowerCase();

    if (hostname !== "t.me" && hostname !== "telegram.me") {
        return null;
    }

    const parts = url.pathname.split("/").filter(Boolean);

    let channel = "";
    let messageId = "";

    if (parts.length === 2) {
        [channel, messageId] = parts;
    } else if (parts.length === 3 && parts[0] === "s") {
        [, channel, messageId] = parts;
    }

    if (
        !channel ||
        !/^[a-zA-Z0-9_]+$/.test(channel) ||
        !/^\d+$/.test(messageId) ||
        channel.toLowerCase() === "c"
    ) {
        return null;
    }

    return {
        type: "telegram",
        embedUrl: `https://t.me/${channel}/${messageId}?embed=1`,
        originalUrl: url.href,
        embeddable: true
    };
}

function getMediaInfo(value) {
    const url = getSafeUrl(value);

    if (!url) return null;

    const hostname = url.hostname.toLowerCase();
    const path = url.pathname.toLowerCase();

    const telegram = getTelegramInfo(url);

    if (telegram) return telegram;

    if (hostname === "t.me" || hostname === "telegram.me") {
        return {
            type: "link",
            originalUrl: url.href,
            embeddable: false
        };
    }

    const driveId = getGoogleDriveId(url);

    if (driveId) {
        return {
            type: "google-drive",
            embedUrl: `https://drive.google.com/file/d/${driveId}/preview`,
            originalUrl: url.href,
            embeddable: true
        };
    }

    if (
        hostname === "youtube.com" ||
        hostname.endsWith(".youtube.com") ||
        hostname === "youtu.be"
    ) {
        let videoId = "";

        if (hostname === "youtu.be") {
            videoId = url.pathname.split("/").filter(Boolean)[0] || "";
        } else if (url.pathname === "/watch") {
            videoId = url.searchParams.get("v") || "";
        } else {
            const match = url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/);
            videoId = match ? match[1] : "";
        }

        if (/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
            return {
                type: "iframe",
                embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}`,
                originalUrl: url.href,
                embeddable: true
            };
        }

        return {
            type: "link",
            originalUrl: url.href,
            embeddable: false
        };
    }

    if (hostname === "vimeo.com" || hostname.endsWith(".vimeo.com")) {
        const match = url.pathname.match(/\/(\d+)/);

        if (match) {
            return {
                type: "iframe",
                embedUrl: `https://player.vimeo.com/video/${match[1]}`,
                originalUrl: url.href,
                embeddable: true
            };
        }

        return {
            type: "link",
            originalUrl: url.href,
            embeddable: false
        };
    }

    if (/\.(mp4|webm|ogv|mov|m4v)$/i.test(path)) {
        return {
            type: "video",
            embedUrl: url.href,
            originalUrl: url.href,
            embeddable: true
        };
    }

    if (/\.(mp3|wav|ogg|m4a|aac|flac)$/i.test(path)) {
        return {
            type: "audio",
            embedUrl: url.href,
            originalUrl: url.href,
            embeddable: true
        };
    }

    return {
        type: "link",
        originalUrl: url.href,
        embeddable: false
    };
}

function createPlaceholder() {
    const placeholder = document.createElement("div");
    placeholder.className = "media-placeholder";

    const icon = document.createElement("span");
    icon.textContent = "▶";

    const text = document.createElement("div");
    text.textContent = "محتوى الدرس";

    placeholder.append(icon, text);

    return placeholder;
}

function createThumbnail(lesson) {
    const media = document.createElement("div");
    media.className = "lesson-media";

    const thumbnail = getSafeUrl(lesson.thumbnail_url);

    if (thumbnail) {
        const image = document.createElement("img");
        image.src = thumbnail.href;
        image.alt = lesson.title || "صورة الدرس";
        image.loading = "lazy";
        image.referrerPolicy = "no-referrer";

        image.addEventListener("error", () => {
            media.replaceChildren(createPlaceholder());
        }, { once: true });

        media.appendChild(image);
    } else {
        media.appendChild(createPlaceholder());
    }

    const playIcon = document.createElement("span");
    playIcon.className = "lesson-play-icon";
    playIcon.textContent = "▶";
    media.appendChild(playIcon);

    return media;
}

function createLessonItem(lesson, index) {
    const item = document.createElement("button");
    item.type = "button";
    item.className = "lesson";

    const thumbnail = createThumbnail(lesson);

    const content = document.createElement("div");
    content.className = "lesson-content";

    const title = document.createElement("h3");
    title.textContent = lesson.title || "درس بدون عنوان";

    const description = document.createElement("p");
    description.textContent = lesson.description || "لا يوجد وصف لهذا الدرس.";

    const openLabel = document.createElement("span");
    openLabel.className = "lesson-open-label";
    openLabel.textContent = "مشاهدة الدرس";

    content.append(title, description, openLabel);
    item.append(thumbnail, content);

    item.addEventListener("click", () => {
        openLesson(lesson, index);
    });

    return item;
}

function updateLessonCount(count) {
    lessonCount.textContent = `${count} ${count === 1 ? "درس" : "دروس"}`;
}

function stopVideo() {
    videoPlayer.src = "";
    videoPlayerContainer.replaceChildren(videoPlayer);
    videoPlayer.removeAttribute("src");
    videoPlayer.load();
    setVisible(videoError, false);
}

function showEmbeddedVideo(lesson) {
    const info = getMediaInfo(lesson.video_url);

    stopVideo();

    if (!info || !info.embeddable) {
        setVisible(videoPlayerContainer, false);
        setVisible(videoError, true);
        embedButton.disabled = true;
        embedButton.classList.remove("active");
        originalButton.classList.add("active");
        return;
    }

    setVisible(videoPlayerContainer, true);
    setVisible(videoError, false);

    embedButton.disabled = false;
    embedButton.classList.add("active");
    originalButton.classList.remove("active");

    if (info.type === "video") {
        const player = document.createElement("video");
        player.controls = true;
        player.playsInline = true;
        player.preload = "metadata";

        const thumbnail = getSafeUrl(lesson.thumbnail_url);

        if (thumbnail) {
            player.poster = thumbnail.href;
        }

        player.src = info.embedUrl;
        videoPlayerContainer.replaceChildren(player);
        return;
    }

    if (info.type === "audio") {
        const player = document.createElement("audio");
        player.controls = true;
        player.preload = "metadata";
        player.src = info.embedUrl;
        videoPlayerContainer.replaceChildren(player);
        return;
    }

    const iframe = document.createElement("iframe");
    iframe.src = info.embedUrl;
    iframe.title = lesson.title || "مشغل الدرس";
    iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
    iframe.allowFullscreen = true;
    iframe.referrerPolicy = "strict-origin-when-cross-origin";

    if (info.type === "telegram") {
        iframe.scrolling = "no";
        iframe.referrerPolicy = "no-referrer";
    }

    videoPlayerContainer.replaceChildren(iframe);
}

function showOriginalVideo(lesson) {
    const info = getMediaInfo(lesson.video_url);

    if (!info || !info.originalUrl) return;

    stopVideo();

    embedButton.classList.remove("active");
    originalButton.classList.add("active");
    embedButton.disabled = !info.embeddable;

    window.open(info.originalUrl, "_blank", "noopener,noreferrer");
}

function openLesson(lesson, index) {
    selectedLesson = lesson;

    const lessonId = lesson.id ? String(lesson.id) : `index-${index}`;

    history.pushState(
        { lessonId },
        "",
        `${window.location.pathname}${window.location.search}#lesson=${encodeURIComponent(lessonId)}`
    );

    renderVideoPage();
}

function renderVideoPage() {
    if (!selectedLesson) return;

    videoTitle.textContent = selectedLesson.title || "درس بدون عنوان";
    videoDescription.textContent = selectedLesson.description || "لا يوجد وصف لهذا الدرس.";

    const info = getMediaInfo(selectedLesson.video_url);

    originalButton.href = info?.originalUrl || "#";
    originalButton.classList.remove("active");
    embedButton.classList.remove("active");

    if (info?.embeddable) {
        showEmbeddedVideo(selectedLesson);
    } else {
        stopVideo();
        setVisible(videoPlayerContainer, false);
        setVisible(videoError, true);
        embedButton.disabled = true;
        originalButton.classList.add("active");
    }

    setVisible(lessonsPage, false);
    setVisible(videoPage, true);

    window.scrollTo({ top: 0, behavior: "smooth" });
}

function returnToLessons(updateHistory = true) {
    stopVideo();
    selectedLesson = null;

    setVisible(videoPage, false);
    setVisible(lessonsPage, true);

    if (updateHistory) {
        history.pushState({}, "", `${window.location.pathname}${window.location.search}`);
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
}

function restoreRoute() {
    const match = window.location.hash.match(/^#lesson=(.+)$/);

    if (!match) {
        if (selectedLesson) {
            returnToLessons(false);
        }
        return;
    }

    const lessonId = decodeURIComponent(match[1]);

    let index = loadedLessons.findIndex(lesson => String(lesson.id) === lessonId);

    if (index === -1 && lessonId.startsWith("index-")) {
        index = Number(lessonId.substring(6));
    }

    if (index >= 0 && index < loadedLessons.length) {
        selectedLesson = loadedLessons[index];
        renderVideoPage();
    }
}

async function loadLessons() {
    setVisible(loading, true);
    setVisible(errorElement, false);
    setVisible(empty, false);
    setVisible(lessonsPage, true);
    setVisible(videoPage, false);

    lessonsContainer.replaceChildren();
    loadedLessons = [];
    selectedLesson = null;

    const token = new URLSearchParams(window.location.search).get("student");

    if (!token || token.length > 128) {
        showError("رابط الطالب غير صالح أو غير مكتمل.");
        return;
    }

    try {
        const { data, error } = await supabase.rpc("get_student_lessons", {
            p_token: token
        });

        if (error) throw error;

        setVisible(loading, false);

        if (!data || data.length === 0) {
            studentName.textContent = "دروسي";
            welcome.textContent = "لا توجد دروس مخصصة لك حاليًا.";
            updateLessonCount(0);
            setVisible(empty, true);
            return;
        }

        loadedLessons = data;

        studentName.textContent = data[0].student_name || "دروسي";
        welcome.textContent = "إليك الدروس المخصصة لك.";
        updateLessonCount(data.length);

        const fragment = document.createDocumentFragment();

        data.forEach((lesson, index) => {
            fragment.appendChild(createLessonItem(lesson, index));
        });

        lessonsContainer.appendChild(fragment);

        restoreRoute();

    } catch (error) {
        showError("تعذر تحميل الدروس. يُرجى التأكد من صحة الرابط والمحاولة مرة أخرى لاحقًا.");
        console.error(error);
    }
}

retryButton.addEventListener("click", loadLessons);

backToLessons.addEventListener("click", () => {
    if (window.location.hash.startsWith("#lesson=")) {
        history.back();
    } else {
        returnToLessons();
    }
});

embedButton.addEventListener("click", () => {
    if (selectedLesson) {
        showEmbeddedVideo(selectedLesson);
    }
});

originalButton.addEventListener("click", event => {
    if (!selectedLesson) return;

    const info = getMediaInfo(selectedLesson.video_url);

    if (!info?.originalUrl) {
        event.preventDefault();
        return;
    }

    originalButton.href = info.originalUrl;
});

videoErrorOriginal.addEventListener("click", event => {
    if (!selectedLesson) {
        event.preventDefault();
        return;
    }

    const info = getMediaInfo(selectedLesson.video_url);

    if (!info?.originalUrl) {
        event.preventDefault();
        return;
    }

    videoErrorOriginal.href = info.originalUrl;
});

window.addEventListener("popstate", restoreRoute);

loadLessons();
