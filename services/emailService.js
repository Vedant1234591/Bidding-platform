// utils/emailService.js
const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS, // App Password
  },
});

exports.sendEmail = async ({ to, subject, html }) => {
  const mailOptions = {
    from: `"Propload" <${process.env.EMAIL_USER}>`,
    to,
    subject,
    html,
  };

  return transporter.sendMail(mailOptions);
};

/* ==============================
   OTP (already in use)
============================== */
exports.sendOTPEmail = async (email, otpCode) => {
  return exports.sendEmail({
    to: email,
    subject: "Your OTP Code",
    html: `
      <h2>Your OTP Code</h2>
      <p><strong>${otpCode}</strong></p>
      <p>This code expires in 5 minutes.</p>
    `,
  });
};

/* ==============================
   Project Created (already added earlier)
============================== */
exports.sendProjectCreatedMail = async (customerEmail, project) => {
  return exports.sendEmail({
    to: customerEmail,
    subject: "Your Project Has Been Submitted Successfully",
    html: `
      <h2>Project Submitted Successfully</h2>
      <p>Thank you for submitting your project on <strong>Propload</strong>.</p>
      <p><strong>Project Title:</strong> ${project.title}</p>
      <p><strong>Category:</strong> ${project.category}</p>
      <p>Status: <strong>Pending Admin Verification</strong></p>
      <p>We will notify you once your project gets approved or defected.</p>
    `,
  });
};

/* ==============================
   NEW: Project Approved
============================== */
exports.sendProjectApprovedMail = async (customerEmail, project, remarks) => {
  return exports.sendEmail({
    to: customerEmail,
    subject: "Your Project Has Been Approved",
    html: `
      <h2>Project Approved</h2>
      <p>Your project <strong>"${project.title}"</strong> has been <strong>approved</strong>.</p>
      <p>Bidding is now <strong>active</strong> on your project.</p>
      ${
        remarks
          ? `<p><strong>Remarks:</strong> ${remarks}</p>`
          : ""
      }
      <p>You can track bids and progress from your Propload dashboard.</p>
    `,
  });
};

/* ==============================
   NEW: Project Defected (for "rejected" case)
============================== */
exports.sendProjectDefectedMail = async (customerEmail, project, remarks) => {
  return exports.sendEmail({
    to: customerEmail,
    subject: "Your Project Has Been Defected by Admin",
    html: `
      <h2>Project Defected</h2>
      <p>Your project <strong>"${project.title}"</strong> has been <strong>defected</strong>.</p>
      <p>Please review the remarks, update your project details, and resubmit.</p>
      <p><strong>Remarks:</strong> ${remarks}</p>
      <p>Once updated, you can submit again for verification.</p>
    `,
  });
};

// In utils/emailService.js

exports.sendBidSubmittedSellerMail = async (sellerEmail, project, bid) => {
  if (!sellerEmail) return;

  const formattedAmount = bid.amount?.toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  });

  return exports.sendEmail({
    to: sellerEmail,
    subject: `Bid Submitted Successfully - ${project.title}`,
    html: `
      <h2>Your Bid Has Been Submitted</h2>
      
      <p>Dear Service Provider,</p>

      <p>
        This is a confirmation that your bid has been successfully submitted for the project:
      </p>

      <p>
        <strong>Project Title:</strong> ${project.title}<br/>
        <strong>Category:</strong> ${project.category}<br/>
        <strong>Bid Amount:</strong> ₹${formattedAmount || bid.amount}<br/>
        <strong>Round:</strong> 1
      </p>

      <p>
        The project owner will review all bids once the Round 1 bidding period has ended.
        If your bid is shortlisted, you will be notified for the next steps.
      </p>

      <p>
        You can view the status of this bid anytime from your <strong>“My Bids”</strong> section in your Propload dashboard.
      </p>

      <p>
        Regards,<br/>
        <strong>Propload Team</strong>
      </p>
    `,
  });
};

// In utils/emailService.js

exports.sendBidDefectedSellerMail = async (
  sellerEmail,
  project,
  bid,
  remarks,
  resubmissionDeadline
) => {
  if (!sellerEmail) return;

  const formattedAmount = bid.amount?.toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  });

  const deadlineText = resubmissionDeadline
    ? new Date(resubmissionDeadline).toLocaleString()
    : "within 24 hours";

  return exports.sendEmail({
    to: sellerEmail,
    subject: `Your Bid Has Been Defected – Action Required Within 24 Hours`,
    html: `
      <h2>Your Bid Requires Changes</h2>

      <p>Dear Seller,</p>

      <p>
        The customer has reviewed your bid for the project
        <strong>"${project.title}"</strong> and marked it as
        <strong>DETECTED</strong> with the following remarks:
      </p>

      <blockquote style="border-left:4px solid #ccc;padding-left:10px;margin:10px 0;">
        ${remarks || "No specific remarks provided."}
      </blockquote>

      <p>
        <strong>Current Bid Details:</strong><br/>
        Project: <strong>${project.title}</strong><br/>
        Category: <strong>${project.category}</strong><br/>
        Bid Amount: <strong>₹${formattedAmount || bid.amount}</strong><br/>
        Round: <strong>${bid.round || 1}</strong>
      </p>

      <p>
        You have <strong>24 hours</strong> from the time of defect to
        resubmit your bid with the required changes.
      </p>

      <p>
        <strong>Resubmission Deadline:</strong><br/>
        ${deadlineText}
      </p>

      <p>
        Please log in to your Propload seller dashboard and go to
        <strong>"My Bids"</strong> to update and resubmit this bid.
        If you do not resubmit before the deadline, your bid may be marked as
        <strong>lost</strong> and replaced by another bidder from the waiting queue.
      </p>

      <p>
        Regards,<br/>
        <strong>Propload Team</strong>
      </p>
    `,
  });
};

// utils/emailService.js

exports.sendRound2SelectedSellerMail = async (sellerEmail, project, bid, round2EndDate) => {
  if (!sellerEmail) return;

  const formattedAmount = bid.amount?.toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  });

  const deadlineText = round2EndDate
    ? new Date(round2EndDate).toLocaleString()
    : "within the next 24 hours";

  return exports.sendEmail({
    to: sellerEmail,
    subject: `You Are in the Final Top 3 - ${project.title}`,
    html: `
      <h2>Congratulations! You Are in the Final Top 3</h2>

      <p>Dear Service Provider,</p>

      <p>
        Your bid for the project <strong>"${project.title}"</strong> has been selected
        in the <strong>Top 3</strong>. You are now entering the final bid fight.
      </p>

      <p>
        In this final round, all three selected service providers will compete by
        <strong>editing and resubmitting their bid amount</strong>. You can update your
        bid multiple times during this period to increase your chances of winning.
      </p>

      <p>
        <strong>Important Details:</strong><br/>
        Project: <strong>${project.title}</strong><br/>
        Category: <strong>${project.category}</strong><br/>
        Your Current Bid Amount: <strong>₹${formattedAmount || bid.amount}</strong><br/>
        Round: <strong>Final Round (Round 2)</strong><br/>
        Bid Fight Window: <strong>24 hours</strong><br/>
        Deadline to Update Bids: <strong>${deadlineText}</strong>
      </p>

      <p>
        Please log in to your <strong>Propload Seller Dashboard</strong> and go to
        <strong>"My Bids"</strong> to update your bid amount during the final round.
      </p>

      <p>
        At the end of this final 24-hour window, the customer will select the winner
        based on the final bids.
      </p>

      <p>
        All the best!<br/>
        <strong>Propload Team</strong>
      </p>
    `,
  });
};


// utils/emailService.js

exports.sendBidWonSellerMail = async (sellerEmail, project, bid) => {
  if (!sellerEmail) return;

  const formattedAmount = bid.amount?.toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  });

  return exports.sendEmail({
    to: sellerEmail,
    subject: `You Have Won the Project - ${project.title}`,
    html: `
      <h2>Congratulations! You Have Won the Bid</h2>

      <p>Dear Service Provider,</p>

      <p>
        We are happy to inform you that your bid for the project
        <strong>"${project.title}"</strong> has been selected as the
        <strong>winning bid</strong>.
      </p>

      <p>
        <strong>Winning Bid Details:</strong><br/>
        Project: <strong>${project.title}</strong><br/>
        Category: <strong>${project.category}</strong><br/>
        Winning Amount: <strong>₹${formattedAmount || bid.amount}</strong><br/>
        Final Round: <strong>Round 2</strong>
      </p>

      <p>
        The contract process for this project is now being initialized.
        You will receive further notifications and documents related to the
        contract, terms and next steps through your Propload dashboard and email.
      </p>

      <p>
        Please keep an eye on your <strong>“My Projects / Contracts”</strong> section
        in the seller dashboard for updates.
      </p>

      <p>
        Congratulations once again, and thank you for using <strong>Propload</strong>.
      </p>

      <p>
        Regards,<br/>
        <strong>Propload Team</strong>
      </p>
    `,
  });
};






