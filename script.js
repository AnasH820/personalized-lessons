import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://nhrxgntomefpxtrlhsut.supabase.co";
const SUPABASE_KEY = "sb_publishable_fs52jziHLVGNuYw3twJz0w_IT3-kNVM";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const studentToken = new URLSearchParams(window.location.search).get("student");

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
const embedButton = document.getElementById("embedButton");
const originalButton = document.getElementById("originalButton");
const backToLessons = document.getElementById("backToLessons");
const videoError = document.getElementById("videoError");
const videoErrorOriginal = document.getElementById("videoErrorOriginal");
const quizButton = document.getElementById("quizButton");

const commentsList = document.getElementById("comments-list");
const commentForm = document.getElementById("comment-form");
const commentContent = document.getElementById("comment-content");
const commentImage = document.getElementById("comment-image");
const commentPreview = document.getElementById("comment-preview");
const commentStatus = document.getElementById("comment-status");
const submitComment = document.getElementById("submit-comment");

let videoErrorMessage = videoError?.querySelector("p");

if (videoError && !videoErrorMessage) {
    videoErrorMessage = document.createElement("p");
    videoError.appendChild(videoErrorMessage);
}

let loadedLessons = [];
let selectedLesson = null;
let youtubePlayer = null;
let youtubeApiPromise = null;
let navigationVersion = 0;
let commentsLoadVersion = 0;
let previewUrl = null;

function setVisible(element, visible) {
    if (element) {
        element.classList.toggle("hidden", !visible);
    }
}

function showError(message) {
    setVisible(loading, false);
    setVisible(empty, false);
    setVisible(errorElement, true);

    if (errorMessage) {
        errorMessage.textContent = message;
    }

    console.error(message);
}

function getSafeUrl(value) {
    if (!value || typeof value !== "string") {
        return null;
    }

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

    if (match) {
        return match[1];
    }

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

    if (!url) {
        return null;
    }

    const hostname = url.hostname.toLowerCase();
    const path = url.pathname.toLowerCase();

    const telegram = getTelegramInfo(url);

    if (telegram) {
        return telegram;
    }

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
            type: "iframe",
            embedUrl: `https://drive.google.com/file/d/${driveId}/preview`,
            originalUrl: `https://drive.google.com/file/d/${driveId}/view`,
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
        } else if (path === "/watch") {
            videoId = url.searchParams.get("v") || "";
        } else {
            const match = url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/i);
            videoId = match ? match[1] : "";
        }

        if (/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
            return {
                type: "youtube",
                videoId,
                embedUrl: `https://www.youtube.com/embed/${videoId}`,
                originalUrl: `https://www.youtube.com/watch?v=${videoId}`,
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
                originalUrl: `https://vimeo.com/${match[1]}`,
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

function loadYouTubeApi() {
    if (window.YT && window.YT.Player) {
        return Promise.resolve(window.YT);
    }

    if (youtubeApiPromise) {
        return youtubeApiPromise;
    }

    youtubeApiPromise = new Promise((resolve, reject) => {
        const existingScript = document.querySelector(
            'script[src="https://www.youtube.com/iframe_api"]'
        );

        const previousCallback = window.onYouTubeIframeAPIReady;

        window.onYouTubeIframeAPIReady = () => {
            if (typeof previousCallback === "function") {
                previousCallback();
            }

            resolve(window.YT);
        };

        if (!existingScript) {
            const script = document.createElement("script");
            script.src = "https://www.youtube.com/iframe_api";
            script.async = true;
            script.onerror = () => reject(new Error("تعذر تحميل مشغل YouTube."));
            document.head.appendChild(script);
        }

        setTimeout(() => {
            if (window.YT && window.YT.Player) {
                resolve(window.YT);
            } else {
                reject(new Error("انتهت مهلة تحميل مشغل YouTube."));
            }
        }, 15000);
    });

    return youtubeApiPromise;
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
    const item = document.createElement("article");
    item.className = "lesson";

    const content = document.createElement("div");
    content.className = "lesson-content";

    const title = document.createElement("h3");
    title.textContent = lesson.title || "درس بدون عنوان";

    const description = document.createElement("p");
    description.textContent = lesson.description || "لا يوجد وصف لهذا الدرس.";

    const actions = document.createElement("div");
    actions.className = "lesson-actions";

    const watchButton = document.createElement("button");
    watchButton.type = "button";
    watchButton.className = "lesson-watch-button";
    watchButton.textContent = "مشاهدة الدرس";
    watchButton.addEventListener("click", () => openLesson(lesson, index));

    actions.appendChild(watchButton);

    const quizUrl = getSafeUrl(lesson.quiz_url);

    if (quizUrl) {
        const quizLink = document.createElement("a");
        quizLink.className = "lesson-quiz-button";
        quizLink.href = quizUrl.href;
        quizLink.target = "_blank";
        quizLink.rel = "noopener noreferrer";
        quizLink.textContent = "دخول الاختبار ↗";
        actions.appendChild(quizLink);
    }

    content.append(title, description, actions);
    item.append(createThumbnail(lesson), content);

    return item;
}

function updateLessonCount(count) {
    if (lessonCount) {
        lessonCount.textContent = `${count} ${count === 1 ? "درس" : "دروس"}`;
    }
}

function destroyYouTubePlayer() {
    if (youtubePlayer) {
        try {
            youtubePlayer.destroy();
        } catch {
        }

        youtubePlayer = null;
    }
}

function stopVideo() {
    navigationVersion++;
    destroyYouTubePlayer();

    if (videoPlayerContainer) {
        videoPlayerContainer.replaceChildren();
    }

    setVisible(videoError, false);
}

function showPlayerError(message, lesson) {
    if (selectedLesson !== lesson) {
        return;
    }

    destroyYouTubePlayer();

    if (videoPlayerContainer) {
        videoPlayerContainer.replaceChildren();
    }

    setVisible(videoPlayerContainer, false);
    setVisible(videoError, true);

    if (videoErrorMessage) {
        videoErrorMessage.textContent = message;
    }

    if (embedButton) {
        embedButton.disabled = true;
        embedButton.classList.remove("active");
    }

    if (originalButton) {
        originalButton.classList.add("active");
    }
}

function createIframe(info, lesson) {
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

    return iframe;
}

async function showYouTubePlayer(info, lesson, version) {
    const host = document.createElement("div");
    host.id = "youtubePlayerHost";
    host.style.width = "100%";
    host.style.height = "100%";
    host.style.minHeight = "250px";

    videoPlayerContainer.replaceChildren(host);

    try {
        const YT = await loadYouTubeApi();

        if (
            selectedLesson !== lesson ||
            navigationVersion !== version ||
            videoPage.classList.contains("hidden")
        ) {
            return;
        }

        youtubePlayer = new YT.Player(host, {
            videoId: info.videoId,
            width: "100%",
            height: "100%",
            playerVars: {
                origin: window.location.origin,
                playsinline: 1,
                rel: 0
            },
            events: {
                onReady: () => {
                    if (selectedLesson === lesson && navigationVersion === version) {
                        setVisible(videoError, false);
                        setVisible(videoPlayerContainer, true);
                    }
                },
                onError: event => {
                    const messages = {
                        2: "رابط الفيديو أو معرّف YouTube غير صالح.",
                        5: "تعذر تشغيل الفيديو باستخدام مشغل HTML5.",
                        100: "الفيديو غير موجود أو تمت إزالته.",
                        101: "صاحب الفيديو لا يسمح بتشغيله داخل المواقع الأخرى.",
                        150: "صاحب الفيديو لا يسمح بتشغيله داخل المواقع الأخرى.",
                        153: "YouTube لم يتمكن من التحقق من مصدر طلب التشغيل. تحقق من إعدادات المتصفح أو مرجع الصفحة."
                    };

                    showPlayerError(
                        messages[event.data] || `تعذر تشغيل فيديو YouTube. رمز الخطأ: ${event.data}`,
                        lesson
                    );
                }
            }
        });
    } catch {
        if (selectedLesson !== lesson || navigationVersion !== version) {
            return;
        }

        const iframe = document.createElement("iframe");
        iframe.src = `${info.embedUrl}?playsinline=1&rel=0`;
        iframe.title = lesson.title || "مشغل YouTube";
        iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
        iframe.allowFullscreen = true;
        iframe.referrerPolicy = "strict-origin-when-cross-origin";

        videoPlayerContainer.replaceChildren(iframe);
    }
}

function showEmbeddedVideo(lesson) {
    const info = getMediaInfo(lesson.video_url);

    stopVideo();

    if (!info || !info.embeddable) {
        showPlayerError(
            "لا يوجد فيديو صالح لهذا الدرس، أو أن الرابط لا يدعم التشغيل داخل الموقع.",
            lesson
        );
        return;
    }

    const version = navigationVersion;

    if (embedButton) {
        embedButton.disabled = false;
        embedButton.classList.add("active");
    }

    if (originalButton) {
        originalButton.classList.remove("active");
    }

    setVisible(videoError, false);
    setVisible(videoPlayerContainer, true);

    if (info.type === "youtube") {
        showYouTubePlayer(info, lesson, version);
        return;
    }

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

        player.addEventListener("error", () => {
            showPlayerError(
                "تعذر تحميل ملف الفيديو. تحقق من الرابط أو افتحه في المشغل الأصلي.",
                lesson
            );
        });

        videoPlayerContainer.replaceChildren(player);
        return;
    }

    if (info.type === "audio") {
        const player = document.createElement("audio");
        player.controls = true;
        player.preload = "metadata";
        player.src = info.embedUrl;

        player.addEventListener("error", () => {
            showPlayerError(
                "تعذر تحميل الملف الصوتي. تحقق من الرابط أو افتحه في المشغل الأصلي.",
                lesson
            );
        });

        videoPlayerContainer.replaceChildren(player);
        return;
    }

    videoPlayerContainer.replaceChildren(createIframe(info, lesson));
}

function clearCommentPreview() {
    if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        previewUrl = null;
    }

    if (commentPreview) {
        commentPreview.removeAttribute("src");
        commentPreview.hidden = true;
    }
}

function setCommentStatus(message, isError = false) {
    if (!commentStatus) {
        return;
    }

    commentStatus.textContent = message;
    commentStatus.classList.toggle("error", isError);
}

async function loadComments(lessonId) {
    const version = ++commentsLoadVersion;

    if (!commentsList) {
        return;
    }

    if (!lessonId) {
        commentsList.textContent = "تعذر تحديد الدرس.";
        return;
    }

    commentsList.textContent = "جارٍ تحميل التعليقات...";

    const { data, error } = await supabase
        .from("comments")
        .select("id, author_name, content, image_path, created_at")
        .eq("lesson_id", lessonId)
        .eq("is_approved", true)
        .order("created_at", { ascending: true });

    if (version !== commentsLoadVersion) {
        return;
    }

    if (error) {
        console.error("Comments loading error:", error);
        commentsList.textContent = "تعذر تحميل التعليقات.";
        return;
    }

    commentsList.replaceChildren();

    if (!data || data.length === 0) {
        const placeholder = document.createElement("p");
        placeholder.className = "comments-placeholder";
        placeholder.textContent = "لا توجد تعليقات حتى الآن. كن أول من يشارك رأيه!";
        commentsList.appendChild(placeholder);
        return;
    }

    const fragment = document.createDocumentFragment();

    for (const comment of data) {
        const item = document.createElement("article");
        item.className = "comment-item";

        const header = document.createElement("div");
        header.className = "comment-header";

        const author = document.createElement("strong");
        author.className = "comment-author";
        author.textContent = comment.author_name || "طالب";

        const date = document.createElement("time");
        date.className = "comment-date";

        const createdAt = new Date(comment.created_at);

        date.textContent = createdAt.toLocaleString("ar-EG", {
            dateStyle: "medium",
            timeStyle: "short"
        });

        header.append(author, date);
        item.appendChild(header);

        if (comment.content) {
            const content = document.createElement("p");
            content.className = "comment-content";
            content.textContent = comment.content;
            item.appendChild(content);
        }

        if (comment.image_path) {
            const { data: imageData, error: imageError } = await supabase
                .storage
                .from("comment-images")
                .createSignedUrl(comment.image_path, 3600);

            if (version !== commentsLoadVersion) {
                return;
            }

            if (!imageError && imageData?.signedUrl) {
                const image = document.createElement("img");
                image.className = "comment-image";
                image.src = imageData.signedUrl;
                image.alt = "صورة مرفقة بالتعليق";
                image.loading = "lazy";
                item.appendChild(image);
            }
        }

        fragment.appendChild(item);
    }

    if (version === commentsLoadVersion) {
        commentsList.replaceChildren(fragment);
    }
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
    if (!selectedLesson) {
        return;
    }

    stopVideo();

    if (videoTitle) {
        videoTitle.textContent = selectedLesson.title || "درس بدون عنوان";
    }

    if (videoDescription) {
        videoDescription.textContent = selectedLesson.description || "لا يوجد وصف لهذا الدرس.";
    }

    const quizUrl = getSafeUrl(selectedLesson.quiz_url);

    if (quizButton) {
        if (quizUrl) {
            quizButton.href = quizUrl.href;
            quizButton.target = "_blank";
            quizButton.rel = "noopener noreferrer";
            setVisible(quizButton, true);
        } else {
            quizButton.href = "#";
            setVisible(quizButton, false);
        }
    }

    const info = getMediaInfo(selectedLesson.video_url);

    if (originalButton) {
        originalButton.href = info?.originalUrl || "#";
    }

    if (videoErrorOriginal) {
        videoErrorOriginal.href = info?.originalUrl || "#";
    }

    if (embedButton) {
        embedButton.disabled = !info?.embeddable;
        embedButton.classList.remove("active");
    }

    if (originalButton) {
        originalButton.classList.remove("active");
    }

    setVisible(lessonsPage, false);
    setVisible(videoPage, true);

    loadComments(selectedLesson.id);

    requestAnimationFrame(() => {
        if (!selectedLesson) {
            return;
        }

        if (info?.embeddable) {
            showEmbeddedVideo(selectedLesson);
        } else {
            showPlayerError(
                "لا يوجد فيديو صالح لهذا الدرس، أو أن الرابط لا يدعم التشغيل داخل الموقع.",
                selectedLesson
            );
        }
    });

    window.scrollTo({ top: 0, behavior: "smooth" });
}

function returnToLessons(updateHistory = true) {
    stopVideo();
    selectedLesson = null;
    commentsLoadVersion++;

    setVisible(videoPage, false);
    setVisible(lessonsPage, true);
    setVisible(videoPlayerContainer, true);
    setVisible(quizButton, false);

    if (updateHistory) {
        history.pushState(
            {},
            "",
            `${window.location.pathname}${window.location.search}`
        );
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

    let lessonId;

    try {
        lessonId = decodeURIComponent(match[1]);
    } catch {
        returnToLessons(false);
        return;
    }

    let index = loadedLessons.findIndex(
        lesson => String(lesson.id) === lessonId
    );

    if (index === -1 && lessonId.startsWith("index-")) {
        index = Number(lessonId.substring(6));
    }

    if (
        Number.isInteger(index) &&
        index >= 0 &&
        index < loadedLessons.length
    ) {
        selectedLesson = loadedLessons[index];
        renderVideoPage();
    } else {
        returnToLessons(false);
    }
}

async function loadLessons() {
    if (!lessonsContainer) {
        console.error("Missing HTML element: #lessons");
        showError("تعذر العثور على عنصر عرض الدروس في الصفحة.");
        return;
    }

    stopVideo();
    commentsLoadVersion++;

    setVisible(loading, true);
    setVisible(errorElement, false);
    setVisible(empty, false);
    setVisible(lessonsPage, true);
    setVisible(videoPage, false);
    setVisible(quizButton, false);

    lessonsContainer.replaceChildren();
    loadedLessons = [];
    selectedLesson = null;

    if (!studentToken || studentToken.length > 128) {
        showError("رابط الطالب غير صالح أو غير مكتمل.");
        return;
    }

    try {
        const { data, error } = await supabase.rpc("get_student_lessons", {
            p_token: studentToken
        });

        if (error) {
            throw error;
        }

        console.log("Lessons received from Supabase:", data);

        setVisible(loading, false);

        if (!Array.isArray(data) || data.length === 0) {
            if (studentName) {
                studentName.textContent = "دروسي";
            }

            if (welcome) {
                welcome.textContent = "لا توجد دروس مخصصة لك حاليًا.";
            }

            updateLessonCount(0);
            setVisible(empty, true);
            return;
        }

        loadedLessons = data;

        if (studentName) {
            studentName.textContent = data[0].student_name || "دروسي";
        }

        if (welcome) {
            welcome.textContent = "إليك الدروس المخصصة لك.";
        }

        updateLessonCount(data.length);

        const fragment = document.createDocumentFragment();

        data.forEach((lesson, index) => {
            console.log("Creating lesson:", lesson.title, "Quiz URL:", lesson.quiz_url);
            fragment.appendChild(createLessonItem(lesson, index));
        });

        lessonsContainer.appendChild(fragment);

        console.log("Lessons rendered:", lessonsContainer.children.length);

        restoreRoute();

    } catch (error) {
        console.error("Lesson loading error:", error);
        showError("تعذر تحميل الدروس. يُرجى التأكد من صحة الرابط والمحاولة مرة أخرى لاحقًا.");
    }
}

commentImage?.addEventListener("change", () => {
    clearCommentPreview();
    setCommentStatus("");

    const file = commentImage.files?.[0];

    if (!file) {
        return;
    }

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.type)) {
        commentImage.value = "";
        setCommentStatus("نوع الصورة غير مدعوم. استخدم JPG أو PNG أو WEBP.", true);
        return;
    }

    if (file.size > 5 * 1024 * 1024) {
        commentImage.value = "";
        setCommentStatus("حجم الصورة يجب ألا يتجاوز 5 ميجابايت.", true);
        return;
    }

    previewUrl = URL.createObjectURL(file);
    commentPreview.src = previewUrl;
    commentPreview.hidden = false;
});

commentForm?.addEventListener("submit", async event => {
    event.preventDefault();

    if (!studentToken || !selectedLesson?.id) {
        setCommentStatus("تعذر تحديد الطالب أو الدرس.", true);
        return;
    }

    const content = commentContent.value.trim();
    const image = commentImage.files?.[0];

    if (!content && !image) {
        setCommentStatus("اكتب تعليقًا أو أرفق صورة أولًا.", true);
        return;
    }

    if (content.length > 2000) {
        setCommentStatus("التعليق يجب ألا يتجاوز 2000 حرف.", true);
        return;
    }

    if (image) {
        const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

        if (!allowedTypes.includes(image.type)) {
            setCommentStatus("نوع الصورة غير مدعوم.", true);
            return;
        }

        if (image.size > 5 * 1024 * 1024) {
            setCommentStatus("حجم الصورة يجب ألا يتجاوز 5 ميجابايت.", true);
            return;
        }
    }

    const lessonId = String(selectedLesson.id);

    submitComment.disabled = true;
    submitComment.textContent = "جاري الإرسال...";
    setCommentStatus("");

    try {
        const formData = new FormData();

        formData.append("student_token", studentToken);
        formData.append("lesson_id", lessonId);
        formData.append("content", content);

        if (image) {
            formData.append("image", image);
        }

        const response = await fetch(
            `${SUPABASE_URL}/functions/v1/submit-comment`,
            {
                method: "POST",
                headers: {
                    apikey: SUPABASE_KEY
                },
                body: formData
            }
        );

        const responseText = await response.text();

        let result = {};

        try {
            result = responseText ? JSON.parse(responseText) : {};
        } catch {
            result = {};
        }

        if (!response.ok) {
            throw new Error(
                result.error ||
                result.message ||
                `تعذر إرسال التعليق. رمز الخطأ: ${response.status}`
            );
        }

        commentForm.reset();
        clearCommentPreview();

        setCommentStatus("تم إرسال تعليقك بنجاح.");

        if (
            selectedLesson &&
            String(selectedLesson.id) === lessonId
        ) {
            await loadComments(lessonId);
        }

    } catch (error) {
        console.error("Comment submission error:", error);
        setCommentStatus(error.message || "حدث خطأ أثناء إرسال التعليق.", true);
    } finally {
        submitComment.disabled = false;
        submitComment.textContent = "إرسال التعليق";
    }
});

retryButton?.addEventListener("click", loadLessons);

backToLessons?.addEventListener("click", () => {
    if (window.location.hash.startsWith("#lesson=")) {
        history.back();
    } else {
        returnToLessons();
    }
});

embedButton?.addEventListener("click", () => {
    if (selectedLesson) {
        showEmbeddedVideo(selectedLesson);
    }
});

originalButton?.addEventListener("click", event => {
    if (!selectedLesson) {
        event.preventDefault();
        return;
    }

    const info = getMediaInfo(selectedLesson.video_url);

    if (!info?.originalUrl) {
        event.preventDefault();
        return;
    }

    originalButton.href = info.originalUrl;
});

videoErrorOriginal?.addEventListener("click", event => {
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
