import { NextResponse } from "next/server";
import {
  PDFDocument,
  StandardFonts,
  rgb,
  PDFFont,
  RGB,
} from "pdf-lib";

import { createClient } from "@/lib/supabase/server";

type QuestionData = {
  id: string;
  category: string;
  question: string;
  risk_level: string;
  weight: number;
};

type ResponseRow = {
  id: string;
  answer: string;
  points_awarded: number | null;
  questions: QuestionData | QuestionData[] | null;
};

function getQuestion(
  response: ResponseRow
): QuestionData | null {
  if (!response.questions) {
    return null;
  }

  if (Array.isArray(response.questions)) {
    return response.questions[0] ?? null;
  }

  return response.questions;
}

// --------------------------------------------------
// PDF SAFE TEXT
// --------------------------------------------------

function pdfSafeText(value: string) {
  return value
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/…/g, "...")
    .replace(/✓/g, "[OK]")
    .replace(/→/g, "->")
    .replace(/•/g, "-")
    .replace(/[^\x20-\x7E£]/g, "");
}

// --------------------------------------------------
// RECOMMENDATIONS
// --------------------------------------------------

function getRecommendation(
  question: string,
  category: string
) {
  const text = question.toLowerCase();

  if (
    text.includes("multi-factor") ||
    text.includes("multifactor") ||
    text.includes("mfa")
  ) {
    return "Enable multi-factor authentication on important business accounts, prioritising administrator, email and cloud accounts.";
  }

  if (
    text.includes("backup") ||
    text.includes("backed up")
  ) {
    return "Create regular backups of important business information, protect backups from normal user access and test restoration periodically.";
  }

  if (text.includes("password")) {
    return "Require strong, unique passwords for business accounts and consider using a password manager to reduce password reuse.";
  }

  if (
    text.includes("phishing") ||
    text.includes("email")
  ) {
    return "Improve email security and staff awareness so suspicious emails, links and payment requests can be identified and reported quickly.";
  }

  if (
    text.includes("incident response") ||
    text.includes("cyber incident") ||
    text.includes("data breach")
  ) {
    return "Create a documented cyber incident response plan covering responsibilities, escalation, containment, recovery and important contacts.";
  }

  return `Review this ${category} control and implement an appropriate documented security measure to address the weakness identified.`;
}

// --------------------------------------------------
// WRAP TEXT
// --------------------------------------------------

function wrapText(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number
) {
  const safeText = pdfSafeText(text);

  const words = safeText.split(/\s+/);

  const lines: string[] = [];

  let currentLine = "";

  for (const word of words) {
    const testLine = currentLine
      ? `${currentLine} ${word}`
      : word;

    const width =
      font.widthOfTextAtSize(
        testLine,
        fontSize
      );

    if (width <= maxWidth) {
      currentLine = testLine;
    } else {
      if (currentLine) {
        lines.push(currentLine);
      }

      currentLine = word;
    }
  }

  if (currentLine) {
    lines.push(currentLine);
  }

  return lines;
}

// --------------------------------------------------
// SAFE FILENAME
// --------------------------------------------------

function safeFilename(value: string) {
  return value
    .replace(/[^a-z0-9-_ ]/gi, "")
    .trim()
    .replace(/\s+/g, "-");
}

// --------------------------------------------------
// GET PDF
// --------------------------------------------------

export async function GET() {
  try {
    const supabase = await createClient();

    // --------------------------------------------------
    // USER
    // --------------------------------------------------

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError) {
      console.error(
        "PDF user error:",
        userError.message
      );
    }

    if (!user) {
      return NextResponse.json(
        {
          error: "Unauthorised",
        },
        {
          status: 401,
        }
      );
    }

    // --------------------------------------------------
    // BUSINESS
    // --------------------------------------------------

    const {
      data: business,
      error: businessError,
    } = await supabase
      .from("businesses")
      .select(`
        id,
        name,
        industry,
        employee_count,
        it_management
      `)
      .eq("owner_user_id", user.id)
      .maybeSingle();

    if (businessError) {
      console.error(
        "PDF business error:",
        businessError.message
      );

      throw businessError;
    }

    if (!business) {
      return NextResponse.json(
        {
          error: "Business not found",
        },
        {
          status: 404,
        }
      );
    }

    // --------------------------------------------------
    // LATEST ASSESSMENT
    // --------------------------------------------------

    const {
      data: assessment,
      error: assessmentError,
    } = await supabase
      .from("assessments")
      .select(`
        id,
        score,
        risk_level,
        critical_issues,
        high_issues,
        medium_issues,
        unsure_count,
        completed_at
      `)
      .eq("business_id", business.id)
      .order("completed_at", {
        ascending: false,
      })
      .limit(1)
      .maybeSingle();

    if (assessmentError) {
      console.error(
        "PDF assessment error:",
        assessmentError.message
      );

      throw assessmentError;
    }

    if (!assessment) {
      return NextResponse.json(
        {
          error: "Assessment not found",
        },
        {
          status: 404,
        }
      );
    }

    // --------------------------------------------------
    // RESPONSES
    // --------------------------------------------------

    const {
      data: responseData,
      error: responseError,
    } = await supabase
      .from("responses")
      .select(`
        id,
        answer,
        points_awarded,
        questions (
          id,
          category,
          question,
          risk_level,
          weight
        )
      `)
      .eq(
        "assessment_id",
        assessment.id
      );

    if (responseError) {
      console.error(
        "PDF responses error:",
        responseError.message
      );

      throw responseError;
    }

    const responses =
      (responseData as ResponseRow[] | null) ??
      [];

    const failedResponses =
      responses.filter(
        (response) =>
          response.answer?.toLowerCase() ===
          "no"
      );

    const passedResponses =
      responses.filter(
        (response) =>
          response.answer?.toLowerCase() ===
          "yes"
      );

    const unsureResponses =
      responses.filter(
        (response) =>
          response.answer?.toLowerCase() ===
          "unsure"
      );

    // --------------------------------------------------
    // SORT FAILED RESPONSES
    // --------------------------------------------------

    const riskOrder: Record<
      string,
      number
    > = {
      critical: 1,
      high: 2,
      medium: 3,
      low: 4,
    };

    failedResponses.sort((a, b) => {
      const aQuestion = getQuestion(a);
      const bQuestion = getQuestion(b);

      const aRisk =
        aQuestion?.risk_level?.toLowerCase() ??
        "medium";

      const bRisk =
        bQuestion?.risk_level?.toLowerCase() ??
        "medium";

      return (
        (riskOrder[aRisk] ?? 99) -
        (riskOrder[bRisk] ?? 99)
      );
    });

    // --------------------------------------------------
    // PDF SETUP
    // --------------------------------------------------

    const pdfDoc =
      await PDFDocument.create();

    const regularFont =
      await pdfDoc.embedFont(
        StandardFonts.Helvetica
      );

    const boldFont =
      await pdfDoc.embedFont(
        StandardFonts.HelveticaBold
      );

    const pageWidth = 595.28;
    const pageHeight = 841.89;

    const margin = 55;

    const contentWidth =
      pageWidth - margin * 2;

    const black = rgb(
      0.04,
      0.04,
      0.05
    );

    const darkGray = rgb(
      0.18,
      0.2,
      0.23
    );

    const gray = rgb(
      0.42,
      0.45,
      0.5
    );

    const lightGray = rgb(
      0.75,
      0.77,
      0.8
    );

    let page = pdfDoc.addPage([
      pageWidth,
      pageHeight,
    ]);

    let y = pageHeight - margin;

    // --------------------------------------------------
    // ADD PAGE
    // --------------------------------------------------

    function addPage() {
      page = pdfDoc.addPage([
        pageWidth,
        pageHeight,
      ]);

      y = pageHeight - margin;

      page.drawText("FORTIVRA", {
        x: margin,
        y,
        size: 9,
        font: boldFont,
        color: gray,
      });

      page.drawText(
        "Cyber Security Assessment Report",
        {
          x: pageWidth - margin - 180,
          y,
          size: 8,
          font: regularFont,
          color: gray,
        }
      );

      y -= 35;
    }

    // --------------------------------------------------
    // SPACE CHECK
    // --------------------------------------------------

    function checkSpace(
      required: number
    ) {
      if (y - required < 55) {
        addPage();
      }
    }

    // --------------------------------------------------
    // PARAGRAPH
    // --------------------------------------------------

    function drawParagraph(
      text: string,
      options?: {
        size?: number;
        bold?: boolean;
        color?: RGB;
        gap?: number;
      }
    ) {
      const size =
        options?.size ?? 10;

      const font =
        options?.bold
          ? boldFont
          : regularFont;

      const color =
        options?.color ?? darkGray;

      const lines = wrapText(
        text,
        font,
        size,
        contentWidth
      );

      const lineHeight =
        size + 5;

      checkSpace(
        lines.length *
          lineHeight +
          10
      );

      for (const line of lines) {
        page.drawText(
          pdfSafeText(line),
          {
            x: margin,
            y,
            size,
            font,
            color,
          }
        );

        y -= lineHeight;
      }

      y -= options?.gap ?? 5;
    }

    // --------------------------------------------------
    // SECTION TITLE
    // --------------------------------------------------

    function drawSectionTitle(
      eyebrow: string,
      title: string
    ) {
      checkSpace(80);

      y -= 10;

      page.drawText(
        pdfSafeText(
          eyebrow.toUpperCase()
        ),
        {
          x: margin,
          y,
          size: 8,
          font: boldFont,
          color: gray,
        }
      );

      y -= 25;

      page.drawText(
        pdfSafeText(title),
        {
          x: margin,
          y,
          size: 21,
          font: boldFont,
          color: black,
        }
      );

      y -= 35;
    }

    // ==================================================
    // COVER PAGE
    // ==================================================

    page.drawText("FORTIVRA", {
      x: margin,
      y,
      size: 12,
      font: boldFont,
      color: gray,
    });

    y -= 75;

    page.drawText(
      "Cyber Security",
      {
        x: margin,
        y,
        size: 35,
        font: boldFont,
        color: black,
      }
    );

    y -= 42;

    page.drawText(
      "Assessment Report",
      {
        x: margin,
        y,
        size: 35,
        font: boldFont,
        color: black,
      }
    );

    y -= 55;

    drawParagraph(
      pdfSafeText(business.name),
      {
        size: 18,
        bold: true,
        color: darkGray,
        gap: 20,
      }
    );

    const reportDate =
      assessment.completed_at
        ? new Date(
            assessment.completed_at
          ).toLocaleDateString(
            "en-GB",
            {
              day: "2-digit",
              month: "long",
              year: "numeric",
            }
          )
        : "Unknown";

    drawParagraph(
      `Assessment date: ${reportDate}`,
      {
        size: 10,
        color: gray,
      }
    );

    drawParagraph(
      `Report reference: ${assessment.id
        .slice(0, 8)
        .toUpperCase()}`,
      {
        size: 10,
        color: gray,
      }
    );

    y -= 45;

    const score = Math.round(
      Number(
        assessment.score ?? 0
      )
    );

    const scoreText =
      String(score);

    page.drawText(scoreText, {
      x: margin,
      y,
      size: 65,
      font: boldFont,
      color: black,
    });

    const scoreWidth =
      boldFont.widthOfTextAtSize(
        scoreText,
        65
      );

    page.drawText("/100", {
      x:
        margin +
        scoreWidth +
        10,
      y: y + 8,
      size: 20,
      font: regularFont,
      color: gray,
    });

    y -= 45;

    page.drawText(
      pdfSafeText(
        assessment.risk_level ??
          "Unknown Risk"
      ),
      {
        x: margin,
        y,
        size: 17,
        font: boldFont,
        color: darkGray,
      }
    );

    y -= 70;

    page.drawLine({
      start: {
        x: margin,
        y,
      },

      end: {
        x:
          pageWidth -
          margin,
        y,
      },

      thickness: 1,

      color: lightGray,
    });

    y -= 30;

    drawParagraph(
      "This report summarises the organisation's latest Fortivra cyber security assessment and identifies areas where security controls can be strengthened.",
      {
        size: 11,
        color: gray,
      }
    );

    // ==================================================
    // EXECUTIVE SUMMARY
    // ==================================================

    addPage();

    drawSectionTitle(
      "Executive Summary",
      "Security Overview"
    );

    drawParagraph(
      `${business.name} achieved a cyber security score of ${score}/100. The assessment identified ${assessment.critical_issues ?? 0} critical, ${assessment.high_issues ?? 0} high and ${assessment.medium_issues ?? 0} medium priority issues.`,
      {
        size: 11,
      }
    );

    drawParagraph(
      `${passedResponses.length} assessed controls were confirmed as being in place, while ${failedResponses.length} controls require improvement and ${unsureResponses.length} require further verification.`,
      {
        size: 11,
      }
    );

    y -= 15;

    drawParagraph(
      `Industry: ${
        business.industry ??
        "Not specified"
      }`,
      {
        size: 10,
        bold: true,
      }
    );

    drawParagraph(
      `Employees: ${
        business.employee_count ??
        "Not specified"
      }`,
      {
        size: 10,
        bold: true,
      }
    );

    drawParagraph(
      `IT Management: ${
        business.it_management ??
        "Not specified"
      }`,
      {
        size: 10,
        bold: true,
      }
    );

    // ==================================================
    // PRIORITY FINDINGS
    // ==================================================

    drawSectionTitle(
      "Security Findings",
      "Priority Improvements"
    );

    if (
      failedResponses.length ===
      0
    ) {
      drawParagraph(
        "No failed controls were identified in this assessment.",
        {
          size: 11,
        }
      );
    }

    failedResponses.forEach(
      (response, index) => {
        const question =
          getQuestion(response);

        if (!question) {
          return;
        }

        checkSpace(145);

        const risk =
          question.risk_level
            ?.toUpperCase() ??
          "UNKNOWN";

        page.drawText(
          pdfSafeText(
            `${String(
              index + 1
            ).padStart(
              2,
              "0"
            )}   ${risk} PRIORITY   |   ${question.category}`
          ),
          {
            x: margin,
            y,
            size: 9,
            font: boldFont,
            color: gray,
          }
        );

        y -= 22;

        drawParagraph(
          question.question,
          {
            size: 12,
            bold: true,
            color: black,
            gap: 5,
          }
        );

        page.drawText(
          "RECOMMENDED ACTION",
          {
            x: margin,
            y,
            size: 8,
            font: boldFont,
            color: gray,
          }
        );

        y -= 18;

        drawParagraph(
          getRecommendation(
            question.question,
            question.category
          ),
          {
            size: 10,
            color: darkGray,
            gap: 12,
          }
        );

        page.drawLine({
          start: {
            x: margin,
            y,
          },

          end: {
            x:
              pageWidth -
              margin,
            y,
          },

          thickness: 0.5,

          color: lightGray,
        });

        y -= 22;
      }
    );

    // ==================================================
    // POSITIVE CONTROLS
    // ==================================================

    drawSectionTitle(
      "Existing Controls",
      "Areas Performing Well"
    );

    drawParagraph(
      `${passedResponses.length} security controls were confirmed as being in place during the assessment.`,
      {
        size: 11,
      }
    );

    passedResponses.forEach(
      (response) => {
        const question =
          getQuestion(response);

        if (!question) {
          return;
        }

        checkSpace(45);

        const controlText =
          `[OK] ${question.question}`;

        const lines = wrapText(
          controlText,
          regularFont,
          10,
          contentWidth
        );

        for (const line of lines) {
          page.drawText(
            pdfSafeText(line),
            {
              x: margin,
              y,
              size: 10,
              font: regularFont,
              color: darkGray,
            }
          );

          y -= 15;
        }

        y -= 5;
      }
    );

    // ==================================================
    // UNSURE RESPONSES
    // ==================================================

    if (
      unsureResponses.length > 0
    ) {
      drawSectionTitle(
        "Verification Required",
        "Controls Marked Not Sure"
      );

      drawParagraph(
        "The following controls could not be confirmed during the assessment. These should be checked internally rather than assumed to be in place.",
        {
          size: 11,
        }
      );

      unsureResponses.forEach(
        (response) => {
          const question =
            getQuestion(response);

          if (!question) {
            return;
          }

          checkSpace(45);

          drawParagraph(
            question.question,
            {
              size: 10,
              bold: true,
              gap: 4,
            }
          );

          drawParagraph(
            question.category,
            {
              size: 8,
              color: gray,
              gap: 8,
            }
          );
        }
      );
    }

    // ==================================================
    // DISCLAIMER
    // ==================================================

    drawSectionTitle(
      "Important Information",
      "About This Report"
    );

    drawParagraph(
      "This Fortivra assessment is intended to help organisations identify potential areas for cyber security improvement. It does not constitute a penetration test, formal security audit, Cyber Essentials certification, legal advice, regulatory advice or a guarantee that all cyber security weaknesses have been identified.",
      {
        size: 9,
        color: gray,
      }
    );

    y -= 15;

    drawParagraph(
      "Fortivra Cyber Security",
      {
        size: 10,
        bold: true,
      }
    );

    drawParagraph(
      `Report reference: ${assessment.id
        .slice(0, 8)
        .toUpperCase()}`,
      {
        size: 8,
        color: gray,
      }
    );

    // ==================================================
    // PAGE NUMBERS
    // ==================================================

    const pages =
      pdfDoc.getPages();

    pages.forEach(
      (
        currentPage,
        index
      ) => {
        const pageNumber =
          `${index + 1} / ${
            pages.length
          }`;

        currentPage.drawText(
          pageNumber,
          {
            x:
              pageWidth -
              margin -
              25,

            y: 28,

            size: 8,

            font:
              regularFont,

            color: gray,
          }
        );
      }
    );

    // ==================================================
    // SAVE PDF
    // ==================================================

    const pdfBytes =
      await pdfDoc.save();

    const filename =
      `Fortivra-${safeFilename(
        business.name
      )}-Security-Report.pdf`;

    return new NextResponse(
      Buffer.from(pdfBytes),
      {
        status: 200,

        headers: {
          "Content-Type":
            "application/pdf",

          "Content-Disposition":
            `attachment; filename="${filename}"`,

          "Cache-Control":
            "private, no-store",
        },
      }
    );
  } catch (error) {
    console.error(
      "PDF generation failed:",
      error
    );

    return NextResponse.json(
      {
        error:
          "Unable to generate security report.",
      },
      {
        status: 500,
      }
    );
  }
}