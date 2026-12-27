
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
    if (!value) return null;

    try {
        const url = new URL(value);

        if (url.protocol !== "https:" && url.protocol !== "http:") {
            return null;
        }

        return url;
    } catch {
        return null;
    }
}

function getMediaInfo(value) {
    const url = getSafeUrl(value);

    if (!url) return null;

    const hostname = url.hostname.toLowerCase();
    const path = url.pathname.toLowerCase();

    const youtubeMatch = hostname.match(/(^|\.)youtube\.com$/) || hostname === "youtu.be";

    if (youtubeMatch) {
        let videoId = "";

        if (hostname === "youtu.be") {
            videoId = url.pathname.split("/").filter(Boolean)[0] || "";
        } else if (url.pathname === "/watch") {
            videoId = url.searchParams.get("v") || "";
        } else {
            const match = url.pathname.match(/^\/(?:embed|shorts)\/([^/]+)/);
            videoId = match ? match[1] : "";
        }

        if (/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
            return {
                type: "iframe",
                url: `https://www.youtube-nocookie.com/embed/${videoId}`
            };
        }

        return { type: "link", url: url.href };
    }

    if (hostname === "vimeo.com" || hostname.endsWith(".vimeo.com")) {
        const match = url.pathname.match(/\/(\d+)/);

        if (match) {
            return {
                type: "iframe",
                url: `https://player.vimeo.com/video/${match[1]}`
            };
        }

        return { type: "link", url: url.href };
    }

    if (/\.(mp4|webm|ogv|mov|m4v)$/i.test(path)) {
        return { type: "video", url: url.href };
    }

    if (/\.(mp3|wav|ogg|m4a|aac|flac)$/i.test(path)) {
        return { type: "audio", url: url.href };
    }

    return { type: "link", url: url.href };
}

function createMediaElement(lesson) {
    const media = document.createElement("div");
    media.className = "lesson-media";

    const info = getMediaInfo(lesson.video_url);

    if (!info) {
        if (lesson.thumbnail_url) {
            const imageUrl = getSafeUrl(lesson.thumbnail_url);

            if (imageUrl) {
                const image = document.createElement("img");
                image.src = imageUrl.href;
                image.alt = lesson.title || "صورة الدرس";
                image.loading = "lazy";
                image.referrerPolicy = "no-referrer";
                media.appendChild(image);
                return media;
            }
        }

        media.appendChild(createPlaceholder());
        return media;
    }

    if (info.type === "video") {
        const video = document.createElement("video");
        video.controls = true;
        video.playsInline = true;
        video.preload = "metadata";

        const thumbnail = getSafeUrl(lesson.thumbnail_url);

        if (thumbnail) {
            video.poster = thumbnail.href;
        }

        video.src = info.url;
        media.appendChild(video);
    } else if (info.type === "audio") {
        const audio = document.createElement("audio");
        audio.controls = true;
        audio.preload = "metadata";
        audio.src = info.url;
        media.appendChild(audio);
    } else if (info.type === "iframe") {
        const iframe = document.createElement("iframe");
        iframe.src = info.url;
        iframe.title = lesson.title || "مشغل الدرس";
        iframe.loading = "lazy";
        iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
        iframe.allowFullscreen = true;
        media.appendChild(iframe);
    } else if (lesson.thumbnail_url) {
        const imageUrl = getSafeUrl(lesson.thumbnail_url);

        if (imageUrl) {
            const image = document.createElement("img");
            image.src = imageUrl.href;
            image.alt = lesson.title || "صورة الدرس";
            image.loading = "lazy";
            image.referrerPolicy = "no-referrer";
            media.appendChild(image);
        } else {
            media.appendChild(createPlaceholder());
        }
    } else {
        media.appendChild(createPlaceholder());
    }

    return media;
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

function createLessonCard(lesson) {
    const card = document.createElement("article");
    card.className = "lesson";

    card.appendChild(createMediaElement(lesson));

    const content = document.createElement("div");
    content.className = "lesson-content";

    const title = document.createElement("h3");
    title.textContent = lesson.title || "درس بدون عنوان";

    const description = document.createElement("p");
    description.textContent = lesson.description || "";

    content.append(title, description);

    const info = getMediaInfo(lesson.video_url);

    if (info && info.type === "link") {
        const link = document.createElement("a");
        link.href = info.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = "فتح محتوى الدرس ↗";
        content.appendChild(link);
    }

    card.appendChild(content);
    return card;
}

function updateLessonCount(count) {
    lessonCount.textContent = `${count} ${count === 1 ? "درس" : "دروس"}`;
}

async function loadLessons() {
    setVisible(loading, true);
    setVisible(errorElement, false);
    setVisible(empty, false);
    lessonsContainer.replaceChildren();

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

        studentName.textContent = data[0].student_name || "دروسي";
        welcome.textContent = "إليك الدروس المخصصة لك.";
        updateLessonCount(data.length);

        const fragment = document.createDocumentFragment();

        data.forEach(lesson => {
            fragment.appendChild(createLessonCard(lesson));
        });

        lessonsContainer.appendChild(fragment);

    } catch (error) {
        showError("تعذر تحميل الدروس. يُرجى التأكد من صحة الرابط والمحاولة مرة أخرى لاحقًا.");
        console.error(error);
    }
}

retryButton.addEventListener("click", loadLessons);

loadLessons();
