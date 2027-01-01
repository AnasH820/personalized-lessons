# محاضرات دكتور حمادة إسماعيل

ارفع الملفات بنفس البنية التالية إلى جذر مستودع GitHub Pages:

- index.html
- style.css
- script.js
- assets/title-banner.webp
- assets/mosque-background.webp

يستخدم الموقع:
- Supabase RPC: get_student_lessons(p_token)
- Supabase RPC: get_student_comments(p_token, p_lesson_id)
- Edge Function: submit-comment
- Edge Function: get-comment-image

رابط الطالب:
https://YOUR-DOMAIN/?student=STUDENT_ACCESS_TOKEN

ملاحظة: تم الحفاظ على أسماء الدوال والحقول وطريقة رفع التعليقات الموجودة في ملف JavaScript الذي أرسلته. يجب أن تكون دوال RPC وEdge Functions موجودة في مشروع Supabase لديك.
