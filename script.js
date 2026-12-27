
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://nhrxgntomefpxtrlhsut.supabase.co";
const SUPABASE_KEY = "sb_publishable_fs52jziHLVGNuYw3twJz0w_IT3-kNVM";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const studentName = document.getElementById("studentName");
const welcome = document.getElementById("welcome");
const lessonsContainer = document.getElementById("lessons");
const errorElement = document.getElementById("error");

async function loadLessons() {
    const token = new URLSearchParams(window.location.search).get("student");

    if (!token || token.length > 128) {
        welcome.textContent = "";
        errorElement.textContent = "Invalid or missing student link.";
        return;
    }

    const { data, error } = await supabase.rpc("get_student_lessons", {
        p_token: token
    });

    if (error) {
        welcome.textContent = "";
        errorElement.textContent = "Unable to load lessons. Please try again later.";
        return;
    }

    if (!data || data.length === 0) {
        welcome.textContent = "";
        errorElement.textContent = "No lessons found for this student.";
        return;
    }

    studentName.textContent = data[0].student_name;
    welcome.textContent = "Here are your assigned lessons.";

    lessonsContainer.replaceChildren();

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
                    card.appendChild(image);
                }
            } catch {}
        }

        const content = document.createElement("div");
        content.className = "lesson-content";

        const title = document.createElement("h2");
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
}

loadLessons();
