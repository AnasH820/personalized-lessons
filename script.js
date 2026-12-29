import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://nhrxgntomefpxtrlhsut.supabase.co";
const SUPABASE_KEY = "YOUR_SUPABASE_PUBLISHABLE_KEY";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const params = new URLSearchParams(window.location.search);
const hashParams = new URLSearchParams(window.location.hash.slice(1));

const studentToken = params.get("student");
const currentLessonId = params.get("lesson") || hashParams.get("lesson");

const commentsList = document.getElementById("comments-list");
const commentForm = document.getElementById("comment-form");
const commentContent = document.getElementById("comment-content");
const commentImage = document.getElementById("comment-image");
const commentPreview = document.getElementById("comment-preview");
const submitButton = document.getElementById("submit-comment");
const commentStatus = document.getElementById("comment-status");

let previewUrl = null;

function setStatus(message, isError = false) {
    commentStatus.textContent = message;
    commentStatus.style.color = isError ? "#e05252" : "#28a745";
}

function isValidUUID(value) {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function validatePage() {
    if (!commentsList || !commentForm || !commentContent || !commentImage || !commentPreview || !submitButton || !commentStatus) {
        return false;
    }

    if (!studentToken || !currentLessonId) {
        commentsList.textContent = "تعذر تحديد الطالب أو المحاضرة.";
        commentForm.style.display = "none";
        return false;
    }

    if (!isValidUUID(currentLessonId)) {
        commentsList.textContent = "معرّف المحاضرة غير صحيح. يجب استخدام UUID الخاص بالمحاضرة من قاعدة البيانات.";
        commentForm.style.display = "none";
        return false;
    }

    return true;
}

function clearPreview() {
    if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        previewUrl = null;
    }

    commentPreview.removeAttribute("src");
    commentPreview.hidden = true;
}

commentImage?.addEventListener("change", () => {
    clearPreview();

    const file = commentImage.files[0];

    if (!file) {
        return;
    }

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.type)) {
        commentImage.value = "";
        setStatus("نوع الصورة غير مدعوم. استخدم JPG أو PNG أو WEBP.", true);
        return;
    }

    if (file.size > 5 * 1024 * 1024) {
        commentImage.value = "";
        setStatus("حجم الصورة يجب ألا يتجاوز 5 ميجابايت.", true);
        return;
    }

    previewUrl = URL.createObjectURL(file);
    commentPreview.src = previewUrl;
    commentPreview.hidden = false;
    setStatus("");
});

async function loadComments() {
    commentsList.textContent = "جاري تحميل التعليقات...";

    const { data, error } = await supabase
        .from("comments")
        .select("id, author_name, content, image_path, created_at")
        .eq("lesson_id", currentLessonId)
        .eq("is_approved", true)
        .order("created_at", { ascending: true });

    if (error) {
        commentsList.textContent = "حدث خطأ أثناء تحميل التعليقات.";
        console.error(error);
        return;
    }

    commentsList.replaceChildren();

    if (!data || data.length === 0) {
        commentsList.textContent = "لا توجد تعليقات حتى الآن.";
        return;
    }

    const imageResults = await Promise.all(
        data.map(async comment => {
            if (!comment.image_path) {
                return null;
            }

            const { data: imageData, error: imageError } = await supabase
                .storage
                .from("comment-images")
                .createSignedUrl(comment.image_path, 3600);

            if (imageError) {
                return null;
            }

            return imageData?.signedUrl || null;
        })
    );

    data.forEach((comment, index) => {
        const item = document.createElement("article");
        item.className = "comment-item";

        const header = document.createElement("div");
        header.className = "comment-header";

        const author = document.createElement("strong");
        author.className = "comment-author";
        author.textContent = comment.author_name || "طالب";

        const date = document.createElement("time");
        date.className = "comment-date";

        date.textContent = new Date(comment.created_at).toLocaleString("ar-EG", {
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

        if (imageResults[index]) {
            const image = document.createElement("img");
            image.className = "comment-image";
            image.src = imageResults[index];
            image.alt = "صورة مرفقة بالتعليق";
            image.loading = "lazy";
            item.appendChild(image);
        }

        commentsList.appendChild(item);
    });
}

commentForm?.addEventListener("submit", async event => {
    event.preventDefault();

    if (!validatePage()) {
        return;
    }

    const content = commentContent.value.trim();
    const image = commentImage.files[0];

    if (!content && !image) {
        setStatus("اكتب تعليقًا أو أرفق صورة أولًا.", true);
        return;
    }

    if (content.length > 2000) {
        setStatus("التعليق يجب ألا يتجاوز 2000 حرف.", true);
        return;
    }

    if (image) {
        const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

        if (!allowedTypes.includes(image.type)) {
            setStatus("نوع الصورة غير مدعوم.", true);
            return;
        }

        if (image.size > 5 * 1024 * 1024) {
            setStatus("حجم الصورة يجب ألا يتجاوز 5 ميجابايت.", true);
            return;
        }
    }

    submitButton.disabled = true;
    submitButton.textContent = "جاري الإرسال...";
    setStatus("");

    try {
        const formData = new FormData();

        formData.append("student_token", studentToken);
        formData.append("lesson_id", currentLessonId);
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

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || result.message || "تعذر إرسال التعليق.");
        }

        commentForm.reset();
        clearPreview();

        setStatus("تم إرسال تعليقك بنجاح!");

        await loadComments();
    } catch (error) {
        setStatus(error.message || "حدث خطأ أثناء إرسال التعليق.", true);
    } finally {
        submitButton.disabled = false;
        submitButton.textContent = "إرسال التعليق";
    }
});

if (validatePage()) {
    loadComments();
}
