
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
const empty = document.getElementById("empty");

function showError(message) {
    loading.classList.add("hidden");
    errorElement.textContent = message;
    errorElement.classList.remove("hidden");
}

async function loadLessons() {
    const token = new URLSearchParams(window.location.search).get("student");

    if (!token || token.length > 128) {
        showError("Invalid or missing student link.");
        return;
    }

    try {
        const { data, error } = await supabase.rpc("get_student_lessons", {
            p_token: token
        });

        if (error) throw error;

        loading.classList.add("hidden");

        if (!data || data.length === 0) {
            welcome.textContent = "No lessons are currently assigned.";
            empty.classList.remove("hidden");
            return;
        }

        studentName.textContent = data[0].student_name;
        welcome.textContent = "Here are your assigned lessons.";
        lessonCount.textContent = `${data.length} ${data.length === 1 ? "lesson" : "lessons"}`;

        data.forEach(lesson => {
            const card = document.createElement("article");
            card.className = "lesson";

            if (lesson.thumbnail_url) {
                try {
                    const imageUrl = new URL(lesson.thumbnail_url);

                    if (imageUrl.protocol === "https:" || imageUrl.protocol === "http:") {
                        const image = document.createElement("img");
                        image.src = imageUrl.href;
                        image.alt = lesson.title;
                        image.loading = "lazy";
                        image.referrerPolicy = "no-referrer";
                        card.appendChild(image);
                    }
                } catch {}
            }

            const content = document.createElement("div");
            content.className = "lesson-content";

            const title = document.createElement("h3");
            title.textContent = lesson.title;

            const description = document.createElement("p");
            description.textContent = lesson.description || "";

            content.append(title, description);

            if (lesson.video_url) {
                try {
                    const videoUrl = new URL(lesson.video_url);

                    if (videoUrl.protocol === "https:" || videoUrl.protocol === "http:") {
                        const link = document.createElement("a");
                        link.href = videoUrl.href;
                        link.target = "_blank";
                        link.rel = "noopener noreferrer";
                        link.textContent = "Watch lesson";
                        content.appendChild(link);
                    }
                } catch {}
            }

            card.appendChild(content);
            lessonsContainer.appendChild(card);
        });
    } catch {
        showError("Unable to load lessons. Please check your link or try again later.");
    }
}

loadLessons();
