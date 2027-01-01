
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://nhrxgntomefpxtrlhsut.supabase.co";
const SUPABASE_KEY = "sb_publishable_fs52jziHLVGNuYw3twJz0w_IT3-kNVM";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
const studentToken = new URLSearchParams(window.location.search).get("student");

const elements = {
    studentName: document.getElementById("studentName"),
    welcome: document.getElementById("welcome"),
    lessonsPage: document.getElementById("lessonsPage"),
    lessons: document.getElementById("lessons"),
    lessonCount: document.getElementById("lessonCount"),
    loading: document.getElementById("loading"),
    error: document.getElementById("error"),
    errorMessage: document.getElementById("errorMessage"),
    retryButton: document.getElementById("retryButton"),
    empty: document.getElementById("empty"),
    videoPage: document.getElementById("videoPage"),
    backToLessons: document.getElementById("backToLessons"),
    videoTitle: document.getElementById("videoTitle"),
    videoDescription: document.getElementById("videoDescription"),
    embedButton: document.getElementById("embedButton"),
    originalButton: document.getElementById("originalButton"),
    videoPlayerContainer: document.getElementById("videoPlayerContainer"),
    videoPlayer: document.getElementById("videoPlayer"),
    quizButton: document.getElementById("quizButton"),
    videoError: document.getElementById("videoError"),
    videoErrorOriginal: document.getElementById("videoErrorOriginal"),
    commentsList: document.getElementById("comments-list"),
    commentForm: document.getElementById("comment-form"),
    commentContent: document.getElementById("comment-content"),
    commentImage: document.getElementById("comment-image"),
    commentPreview: document.getElementById("comment-preview"),
    submitComment: document.getElementById("submit-comment"),
    commentStatus: document.getElementById("comment-status")
};

let lessons = [];
let selectedLesson = null;
let currentVideoUrl = "";
let currentEmbedUrl = "";
let commentsRequestId = 0;
let previewObjectUrl = null;

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

function getSafeUrl(value) {
    if (!value) return "";

    try {
        const url = new URL(String(value).trim());

        if (url.protocol !== "https:" && url.protocol !== "http:") {
            return "";
        }

        return url.href;
    } catch {
        return "";
    }
}

function setStatus(status) {
    elements.loading.classList.toggle("hidden", status !== "loading");
    elements.error.classList.toggle("hidden", status !== "error");
    elements.empty.classList.toggle("hidden", status !== "empty");
}

function getMediaInfo(value) {
    const url = getSafeUrl(value);

    if (!url) return null;

    const parsed = new URL(url);
    const hostname = parsed.hostname.replace(/^www\./, "");
    const path = parsed.pathname;

    if (hostname === "youtu.be" || hostname.endsWith("youtube.com")) {
        let videoId = "";

        if (hostname === "youtu.be") {
            videoId = path.split("/").filter(Boolean)[0] || "";
        } else if (path === "/watch") {
            videoId = parsed.searchParams.get("v") || "";
        } else {
            const parts = path.split("/").filter(Boolean);
            const marker = parts.findIndex(part =>
                ["embed", "shorts", "live"].includes(part)
            );

            if (marker !== -1) {
                videoId = parts[marker + 1] || "";
            }
        }

        if (videoId) {
            return {
                type: "youtube",
                original: url,
                embed: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?rel=0`,
                thumbnail: `https://img.youtube.com/vi/${encodeURIComponent(videoId)}/hqdefault.jpg`
            };
        }
    }

    if (hostname === "drive.google.com") {
        const match = path.match(/\/file\/d\/([^/]+)/);
        const fileId = match?.[1] || parsed.searchParams.get("id");

        if (fileId) {
            return {
                type: "drive",
                original: url,
                embed: `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/preview`
            };
        }
    }

    if (hostname === "vimeo.com" || hostname.endsWith(".vimeo.com")) {
        const videoId = path.split("/").filter(Boolean).pop();

        if (videoId && /^\d+$/.test(videoId)) {
            return {
                type: "vimeo",
                original: url,
                embed: `https://player.vimeo.com/video/${videoId}`
            };
        }
    }

    if (hostname === "t.me" || hostname === "telegram.me") {
        const parts = path.split("/").filter(Boolean);

        if (parts.length >= 2) {
            const messageId = parts[1].split("?")[0];

            if (/^\d+$/.test(messageId)) {
                return {
                    type: "telegram",
                    original: url,
                    embed: `https://t.me/${encodeURIComponent(parts[0])}/${messageId}?embed=1`
                };
            }
        }
    }

    if (/\.(mp4|webm|ogg|mov|m4v)(?:$|\?)/i.test(url)) {
        return {
            type: "video",
            original: url,
            embed: url
        };
    }

    if (/\.(mp3|wav|m4a|aac|oga)(?:$|\?)/i.test(url)) {
        return {
            type: "audio",
            original: url,
            embed: url
        };
    }

    return {
        type: "external",
        original: url,
        embed: url
    };
}

function createThumbnail(lesson) {
    const thumbnail = getSafeUrl(lesson.thumbnail_url);

    if (thumbnail) {
        return `<img class="lesson-thumbnail" src="${escapeHTML(thumbnail)}" alt="" loading="lazy">`;
    }

    const media = getMediaInfo(lesson.video_url);

    if (media?.thumbnail) {
        return `<img class="lesson-thumbnail" src="${escapeHTML(media.thumbnail)}" alt="" loading="lazy">`;
    }

    return `<div class="lesson-thumbnail lesson-thumbnail-placeholder" aria-hidden="true">▶</div>`;
}

function normalizeLesson(lesson) {
    return {
        ...lesson,
        id: lesson.lesson_id || lesson.id,
        title: lesson.title || "درس بدون عنوان",
        description: lesson.description || "",
        video_url: lesson.video_url || "",
        thumbnail_url: lesson.thumbnail_url || "",
        quiz_url: lesson.quiz_url || "",
        sort_order: Number(lesson.sort_order ?? 0)
    };
}

function compareLessonOrder(a, b) {
    const orderA = Number(a.sort_order);
    const orderB = Number(b.sort_order);

    if (orderA !== orderB) {
        return orderA - orderB;
    }

    return String(a.id || "").localeCompare(String(b.id || ""));
}

function createLessonItem(lesson, index) {
    const item = document.createElement("button");

    item.type = "button";
    item.className = "lesson-list-item";
    item.dataset.lessonId = String(lesson.id || "");

    item.innerHTML = `
        ${createThumbnail(lesson)}
        <div class="lesson-list-content">
            <h3>${escapeHTML(lesson.title)}</h3>
            <p>${escapeHTML(lesson.description)}</p>
        </div>
        <span class="lesson-list-action">مشاهدة الدرس ←</span>
    `;

    item.addEventListener("click", () => {
        openLesson(lesson, index);
    });

    return item;
}

function renderLessons() {
    elements.lessons.replaceChildren();
    elements.lessonCount.textContent = `${lessons.length} درس`;

    lessons.forEach((lesson, index) => {
        elements.lessons.appendChild(createLessonItem(lesson, index));
    });

    setStatus(lessons.length ? "success" : "empty");
}

async function loadLessons() {
    setStatus("loading");
    elements.lessons.replaceChildren();
    elements.errorMessage.textContent = "";

    if (!studentToken || studentToken.length > 128) {
        elements.errorMessage.textContent = "رابط الدخول غير صالح. يرجى استخدام الرابط الذي تم إرساله إليك.";
        setStatus("error");
        return;
    }

    try {
        const { data, error } = await supabase.rpc("get_student_lessons", {
            p_token: studentToken
        });

        if (error) throw error;

        if (!Array.isArray(data)) {
            throw new Error("لم يتم استلام بيانات الدروس بالشكل الصحيح.");
        }

        console.table(data.map(lesson => ({
            title: lesson.title,
            sort_order: lesson.sort_order,
            lesson_id: lesson.lesson_id
        })));

        lessons = data
            .map(normalizeLesson)
            .sort(compareLessonOrder);

        elements.studentName.textContent = data[0]?.student_name || "دروسي";
        elements.welcome.textContent = "أهلاً بك في مساحتك التعليمية، نتمنى لك رحلة تعلم ممتعة.";

        renderLessons();

        if (window.location.hash.startsWith("#lesson=")) {
            restoreRoute();
        }
    } catch (error) {
        console.error(error);
        elements.errorMessage.textContent = error.message || "حدث خطأ أثناء تحميل الدروس.";
        setStatus("error");
    }
}

function updateRoute(lesson, index) {
    const value = lesson.id || `index-${index}`;
    history.pushState(null, "", `#lesson=${encodeURIComponent(value)}`);
}

function openLesson(lesson, index, updateHistory = true) {
    selectedLesson = lesson;

    if (updateHistory) {
        updateRoute(lesson, index);
    }

    renderVideoPage();
}

function renderVideoPage() {
    if (!selectedLesson) return;

    elements.lessonsPage.classList.add("hidden");
    elements.videoPage.classList.remove("hidden");

    elements.videoTitle.textContent = selectedLesson.title || "عنوان الدرس";
    elements.videoDescription.textContent = selectedLesson.description || "";

    currentVideoUrl = getSafeUrl(selectedLesson.video_url);

    const media = getMediaInfo(currentVideoUrl);
    currentEmbedUrl = media?.embed || "";

    elements.originalButton.href = currentVideoUrl || "#";
    elements.videoErrorOriginal.href = currentVideoUrl || "#";

    elements.originalButton.classList.toggle("disabled", !currentVideoUrl);

    const quizUrl = getSafeUrl(selectedLesson.quiz_url);

    elements.quizButton.classList.toggle("hidden", !quizUrl);
    elements.quizButton.href = quizUrl || "#";

    elements.videoError.classList.add("hidden");

    if (!media) {
        elements.videoPlayerContainer.classList.add("hidden");
        elements.videoError.classList.remove("hidden");
    } else {
        showEmbeddedVideo();
    }

    elements.embedButton.classList.add("active");
    elements.originalButton.classList.remove("active");

    loadComments(selectedLesson.id);
}

function ensureIframePlayer() {
    if (elements.videoPlayer.tagName.toLowerCase() !== "iframe") {
        elements.videoPlayer.remove();

        const iframe = document.createElement("iframe");
        iframe.id = "videoPlayer";
        iframe.title = "مشغل الفيديو";
        iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
        iframe.allowFullscreen = true;
        iframe.referrerPolicy = "strict-origin-when-cross-origin";

        elements.videoPlayerContainer.appendChild(iframe);
        elements.videoPlayer = iframe;
    } else if (!elements.videoPlayer.isConnected) {
        elements.videoPlayerContainer.appendChild(elements.videoPlayer);
    }

    return elements.videoPlayer;
}

function showEmbeddedVideo() {
    if (!currentEmbedUrl) {
        elements.videoPlayerContainer.classList.add("hidden");
        elements.videoError.classList.remove("hidden");
        return;
    }

    const media = getMediaInfo(currentVideoUrl);

    if (!media) return;

    elements.videoPlayerContainer.classList.remove("hidden");
    elements.videoError.classList.add("hidden");

    if (media.type === "video" || media.type === "audio") {
        const tag = media.type === "video" ? "video" : "audio";

        if (elements.videoPlayer.tagName.toLowerCase() !== tag) {
            elements.videoPlayer.remove();

            const player = document.createElement(tag);
            player.id = "videoPlayer";
            player.controls = true;
            player.preload = "metadata";

            if (media.type === "video") {
                player.playsInline = true;
            }

            elements.videoPlayerContainer.appendChild(player);
            elements.videoPlayer = player;
        }

        elements.videoPlayer.src = media.embed;
        return;
    }

    const iframe = ensureIframePlayer();
    iframe.src = media.embed;
    iframe.style.display = "block";
}

function stopCurrentPlayer() {
    const player = elements.videoPlayer;

    if (!player) return;

    if (player.tagName.toLowerCase() === "video" || player.tagName.toLowerCase() === "audio") {
        player.pause();
        player.removeAttribute("src");
        player.load();
    } else {
        player.src = "";
    }
}

function returnToLessons(updateHistory = true) {
    selectedLesson = null;
    commentsRequestId++;

    stopCurrentPlayer();

    if (elements.videoPlayer.tagName.toLowerCase() !== "iframe") {
        elements.videoPlayer.remove();

        const iframe = document.createElement("iframe");
        iframe.id = "videoPlayer";
        iframe.title = "مشغل الفيديو";
        iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
        iframe.allowFullscreen = true;
        iframe.referrerPolicy = "strict-origin-when-cross-origin";

        elements.videoPlayerContainer.appendChild(iframe);
        elements.videoPlayer = iframe;
    }

    elements.lessonsPage.classList.remove("hidden");
    elements.videoPage.classList.add("hidden");

    if (updateHistory) {
        history.pushState(null, "", window.location.pathname + window.location.search);
    }
}

function restoreRoute() {
    const match = window.location.hash.match(/^#lesson=(.+)$/);

    if (!match || !lessons.length) return;

    let routeValue;

    try {
        routeValue = decodeURIComponent(match[1]);
    } catch {
        return;
    }

    let index = -1;

    if (routeValue.startsWith("index-")) {
        const requestedIndex = Number(routeValue.slice(6));

        if (Number.isInteger(requestedIndex)) {
            index = requestedIndex;

            if (index < 0 || index >= lessons.length) {
                index = requestedIndex - 1;
            }
        }
    } else {
        index = lessons.findIndex(lesson => String(lesson.id) === routeValue);
    }

    if (index >= 0 && index < lessons.length) {
        openLesson(lessons[index], index, false);
    }
}

async function loadComments(lessonId) {
    if (!studentToken || !lessonId) return;

    const requestId = ++commentsRequestId;
    elements.commentsList.innerHTML = '<p>جاري تحميل التعليقات...</p>';

    const { data, error } = await supabase.rpc("get_student_comments", {
        p_token: studentToken,
        p_lesson_id: lessonId
    });

    if (requestId !== commentsRequestId) return;

    if (error) {
        console.error("Comments loading error:", error);
        elements.commentsList.innerHTML = '<p>تعذّر تحميل التعليقات.</p>';
        return;
    }

    if (!data || data.length === 0) {
        elements.commentsList.innerHTML = '<p>لا توجد تعليقات بعد.</p>';
        return;
    }

    elements.commentsList.innerHTML = "";

    for (const comment of data) {
        if (requestId !== commentsRequestId) return;

        const card = document.createElement("div");
        card.className = "comment-card";

        const author = document.createElement("strong");
        author.textContent = comment.author_name || "طالب";

        const content = document.createElement("p");
        content.textContent = comment.content || "";

        const date = document.createElement("small");
        date.textContent = new Date(comment.created_at).toLocaleString("ar-EG");

        card.append(author, content, date);

        if (comment.image_path) {
            try {
                const imageResponse = await fetch(
                    `${SUPABASE_URL}/functions/v1/get-comment-image`,
                    {
                        method: "POST",
                        headers: {
                            apikey: SUPABASE_KEY,
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify({
                            student_token: studentToken,
                            image_path: comment.image_path
                        })
                    }
                );

                const imageResult = await imageResponse.json();

                if (!imageResponse.ok || !imageResult.success) {
                    throw new Error(imageResult.error || "Image loading failed.");
                }

                if (requestId !== commentsRequestId) return;

                const image = document.createElement("img");
                image.src = imageResult.signedUrl;
                image.alt = "صورة التعليق";
                image.className = "comment-image";

                card.appendChild(image);
            } catch (imageError) {
                console.error("Comment image loading error:", imageError);
            }
        }

        if (requestId !== commentsRequestId) return;

        elements.commentsList.appendChild(card);
    }
}

function setCommentStatus(message, isError = false) {
    elements.commentStatus.textContent = message;
    elements.commentStatus.classList.toggle("error-text", isError);
}

function resetCommentForm() {
    elements.commentContent.value = "";
    elements.commentImage.value = "";

    if (previewObjectUrl) {
        URL.revokeObjectURL(previewObjectUrl);
        previewObjectUrl = null;
    }

    elements.commentPreview.removeAttribute("src");
    elements.commentPreview.hidden = true;
}

elements.commentImage.addEventListener("change", () => {
    const file = elements.commentImage.files?.[0];

    if (previewObjectUrl) {
        URL.revokeObjectURL(previewObjectUrl);
        previewObjectUrl = null;
    }

    elements.commentPreview.removeAttribute("src");
    elements.commentPreview.hidden = true;

    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.type)) {
        elements.commentImage.value = "";
        setCommentStatus("نوع الصورة غير مدعوم. استخدم JPG أو PNG أو WEBP.", true);
        return;
    }

    if (file.size > 5 * 1024 * 1024) {
        elements.commentImage.value = "";
        setCommentStatus("حجم الصورة يجب ألا يتجاوز 5 ميجابايت.", true);
        return;
    }

    previewObjectUrl = URL.createObjectURL(file);
    elements.commentPreview.src = previewObjectUrl;
    elements.commentPreview.hidden = false;
    setCommentStatus("");
});

elements.commentForm.addEventListener("submit", async event => {
    event.preventDefault();

    if (!selectedLesson?.id) {
        setCommentStatus("تعذّر تحديد الدرس الذي تريد التعليق عليه.", true);
        return;
    }

    const content = elements.commentContent.value.trim();
    const image = elements.commentImage.files?.[0];

    if (!content && !image) {
        setCommentStatus("اكتب تعليقاً أو أرفق صورة أولاً.", true);
        return;
    }

    if (content.length > 2000) {
        setCommentStatus("التعليق طويل جداً.", true);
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

    const lessonId = selectedLesson.id;
    const formData = new FormData();

    formData.append("student_token", studentToken);
    formData.append("lesson_id", lessonId);
    formData.append("content", content);

    if (image) {
        formData.append("image", image);
    }

    elements.submitComment.disabled = true;
    setCommentStatus("جاري إرسال التعليق...");

    try {
        const response = await fetch(`${SUPABASE_URL}/functions/v1/submit-comment`, {
            method: "POST",
            headers: {
                apikey: SUPABASE_KEY,
                Authorization: `Bearer ${SUPABASE_KEY}`
            },
            body: formData
        });

        const result = await response.json().catch(() => ({}));

        if (!response.ok || result.success === false) {
            throw new Error(result.message || "تعذّر إرسال التعليق.");
        }

        if (selectedLesson?.id !== lessonId) return;

        resetCommentForm();
        setCommentStatus("تم إرسال تعليقك بنجاح.");
        await loadComments(lessonId);
    } catch (error) {
        console.error(error);
        setCommentStatus(error.message || "حدث خطأ أثناء إرسال التعليق.", true);
    } finally {
        elements.submitComment.disabled = false;
    }
});

elements.backToLessons.addEventListener("click", () => {
    returnToLessons();
});

elements.embedButton.addEventListener("click", () => {
    if (!selectedLesson) return;

    showEmbeddedVideo();

    elements.embedButton.classList.add("active");
    elements.originalButton.classList.remove("active");
});

elements.originalButton.addEventListener("click", event => {
    if (!currentVideoUrl) {
        event.preventDefault();
        return;
    }

    elements.originalButton.classList.add("active");
    elements.embedButton.classList.remove("active");
});

elements.retryButton.addEventListener("click", loadLessons);

window.addEventListener("popstate", () => {
    if (window.location.hash.startsWith("#lesson=")) {
        restoreRoute();
    } else {
        returnToLessons(false);
    }
});

window.addEventListener("hashchange", () => {
    if (window.location.hash.startsWith("#lesson=")) {
        restoreRoute();
    } else if (selectedLesson) {
        returnToLessons(false);
    }
});

loadLessons();