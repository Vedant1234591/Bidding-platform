const nodemailer = require('nodemailer');

class EmailService {
    constructor() {
        this.transporter = nodemailer.createTransport({
            // Configure with your email service
            host: process.env.EMAIL_HOST,
            port: process.env.EMAIL_PORT,
            secure: false,
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_PASS
            }
        });
    }
    // inside EmailService class

/**
 * Send notice email to a user.
 * recipientEmail: string
 * payload: { title, content, type, priority, recipientName, recipientRole, noticeId, ... }
 */
// Add this method to EmailService class
async sendNewProjectInArea(sellerEmail, projectTitle, pincode, sellerName) {
  if (!sellerEmail) return;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: sellerEmail,
    subject: `New Project in Your Area (Pincode: ${pincode}) - ${projectTitle}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #2563EB;">New Project in Your Area</h2>
        <p>Hi ${sellerName || 'Seller'},</p>
        
        <p>A new project has been posted in your area and is now open for bidding:</p>
        
        <div style="background: #f3f4f6; padding: 15px; border-radius: 8px; margin: 15px 0;">
          <p><strong>Project:</strong> ${projectTitle}</p>
          <p><strong>Location Pincode:</strong> ${pincode}</p>
          <p><strong>Status:</strong> Open for Bidding</p>
        </div>
        
        <p>If you're interested in this project, please submit your bid as soon as possible.</p>
        
        <a href="${process.env.APP_URL}/seller/find-bids"
           style="background: #2563EB; color: white; padding: 12px 24px; 
                  text-decoration: none; border-radius: 6px; display: inline-block; 
                  margin-top: 10px;">
          View Available Projects
        </a>
        
        <p style="margin-top: 20px; color: #666; font-size: 12px;">
          This is an automated notification from Propload. You're receiving this because 
          your registered office location matches the project's pincode.
        </p>
      </div>
    `
  };

  try {
    await this.transporter.sendMail(mailOptions);
    console.log(`✅ New project notification sent to seller: ${sellerEmail}`);
  } catch (err) {
    console.error(`❌ Error sending new project email to ${sellerEmail}:`, err.message);
    throw err;
  }
}


async sendNoticeEmail(recipientEmail, payload = {}) {
  if (!recipientEmail) {
    console.warn('sendNoticeEmail: recipientEmail not provided, skipping.');
    return;
  }

  const {
    title, content, type, priority,
    recipientName, recipientRole, noticeId
  } = payload;

  const fromAddress = process.env.EMAIL_FROM || process.env.EMAIL_USER || `"Propload" <no-reply@${process.env.APP_DOMAIN || 'propload.in'}>`;

  const mailOptions = {
    from: fromAddress,
    to: recipientEmail,
    subject: `[Notice] ${title}`,
    text: `
Hello ${recipientName || ''},

You have a new notice on Propload:

Title: ${title}
Type: ${type || ''}
Priority: ${priority || ''}
Content:
${content}

-- 
This is an automated message from Propload.
    `,
    html: `
      <div style="font-family: Arial, sans-serif; line-height:1.5;">
        <p>Hello ${recipientName || ''},</p>
        <h3 style="margin:8px 0 6px 0;">${title}</h3>
        <p style="margin:0 0 8px 0;"><strong>Type:</strong> ${type || ''} &nbsp; <strong>Priority:</strong> ${priority || ''}</p>
        <div style="white-space:pre-line; margin-bottom:12px;">${content}</div>
        <p style="font-size:12px;color:#666;">This is an automated message from Propload.</p>
      </div>
    `
  };

  // Log minimal info for debugging
  console.log('➤ sendNoticeEmail ->', recipientEmail, '| subject:', mailOptions.subject);

  try {
    const info = await this.transporter.sendMail(mailOptions);
    console.log(`✅ Notice email sent to ${recipientEmail} (messageId=${info.messageId})`);
    return info;
  } catch (err) {
    console.error(`❌ Failed to send notice email to ${recipientEmail}:`, err && err.message ? err.message : err);
    throw err;
  }
}

async sendAdminSupportSubmission(adminEmail, contact) {
  if (!adminEmail) return;
  const { name, email, phone, subject, message, role, userId } = contact;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: adminEmail,
    subject: `Support Request [${role || 'user'}]: ${subject}`,
    text: `
Role: ${role || 'N/A'}
Name: ${name || 'N/A'}
Email: ${email || 'N/A'}
Phone: ${phone || 'N/A'}
Subject: ${subject || ''}
Message:
${message || ''}
UserId: ${userId || ''}
    `
  };

  // send plain-text email (you can also add html if you prefer)
  return this.transporter.sendMail(mailOptions);
}


    async sendAdminContactSubmission(adminEmail, contact) {
  if (!adminEmail) return;

  const { name, email, phone, subject, message } = contact;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: adminEmail,
    subject: `New Contact Submission: ${subject}`,
    html: `
      <div style="font-family: Arial, sans-serif;">
        <h2>New Contact Form Submission</h2>
        <p><strong>Name:</strong> ${name}</p>
        <p><strong>Email:</strong> ${email}</p>
        ${phone ? `<p><strong>Phone:</strong> ${phone}</p>` : ""}
        <p><strong>Subject:</strong> ${subject}</p>
        <p><strong>Message:</strong><br>${message.replace(/\n/g, "<br>")}</p>
      </div>
    `
  };

  return this.transporter.sendMail(mailOptions);
}

    // Notify SELLER: was in top-3 but NOT selected for final round
async sendTop3NotSelectedForFinalRoundSeller(sellerEmail, projectTitle, customerName = null) {
  if (!sellerEmail) return;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: sellerEmail,
    subject: `Not Selected for Final Round - ${projectTitle}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color:#6B7280;">Top-3 Update</h2>
        <p>Hi${customerName ? ` — ${sellerEmail.split('@')[0]}` : ""},</p>
        <p>
          Thank you for participating. Your bid for <strong>${projectTitle}</strong> was shortlisted
          in the top 3 for customer review.
        </p>
        <p>
          However, the customer chose not to include your bid in the final round selection.
          We appreciate your effort and encourage you to keep bidding on other projects.
        </p>

        <div style="margin-top: 12px;">
          <a href="${process.env.APP_URL}/seller/find-bids"
             style="background:#6B7280;color:#fff;padding:10px 18px;border-radius:6px;
                    text-decoration:none;display:inline-block;">
            Find Other Projects
          </a>
        </div>

        <p style="margin-top:18px;color:#111827;font-size:13px;">
          <strong>Tip:</strong> Review your proposal and profile to improve chances in future shortlists.
        </p>

        ${customerName ? `<p style="margin-top:10px;color:#374151;font-size:12px;">
          <strong>Customer:</strong> ${customerName}
        </p>` : ""}

        <p style="margin-top:22px;color:#666;font-size:12px;">
          This is an automated message from Propload. If you have questions, contact support.
        </p>
      </div>
    `
  };

  try {
    await this.transporter.sendMail(mailOptions);
    console.log("✅ Top-3 not selected email sent to seller:", sellerEmail);
  } catch (err) {
    console.error("❌ Error sending Top-3 not selected email to seller:", err.message || err);
  }
}


async sendAdminProjectSubmitted(adminEmail, projectTitle, customerName) {
  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: adminEmail,
    subject: `New Project Submitted - ${projectTitle}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px;">
        <h2 style="color:#2563EB;">New Project Submitted</h2>
        <p><strong>Project:</strong> ${projectTitle}</p>
        <p><strong>Submitted By:</strong> ${customerName}</p>
        <p>Please log in to admin panel to review and approve.</p>
        <a href="${process.env.APP_URL}/admin/all-projects"
           style="background:#2563EB;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;">
           Review Project
        </a>
      </div>
    `
  };

  await this.transporter.sendMail(mailOptions);
}
async sendProjectRejected(customerEmail, projectTitle, remarks) {
  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: customerEmail,
    subject: `Project Rejected - ${projectTitle}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px;">
        <h2 style="color:#DC2626;">Project Rejected</h2>
        <p>Your project <strong>${projectTitle}</strong> has been rejected by admin.</p>
        <p><strong>Reason:</strong> ${remarks}</p>
        <p>Please edit and resubmit your project.</p>
        <a href="${process.env.APP_URL}/customer/my-projects"
           style="background:#DC2626;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;">
           Update Project
        </a>
      </div>
    `
  };

  await this.transporter.sendMail(mailOptions);
}

async sendProjectResubmitted(adminEmail, projectTitle, customerName) {
  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: adminEmail,
    subject: `Project Resubmitted - ${projectTitle}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px;">
        <h2 style="color:#2563EB;">Project Resubmitted for Review</h2>
        <p>The project <strong>${projectTitle}</strong> has been updated and resubmitted by <strong>${customerName}</strong> for admin review.</p>
        <p>Please log in to the admin panel to review the changes and take action.</p>
        <a href="${process.env.APP_URL}/admin/all-projects"
           style="background:#2563EB;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;">
           Review Project
        </a>
      </div>
    `
  };

  await this.transporter.sendMail(mailOptions);
}
// 1) Add these methods INSIDE your EmailService class
async sendProjectApproved(customerEmail, projectTitle, remarks) {
  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: customerEmail,
    subject: `Project Approved - ${projectTitle}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px;">
        <h2 style="color:#16A34A;">Your Project Has Been Approved</h2>
        <p>Your project <strong>${projectTitle}</strong> has been approved by admin and bidding is now active.</p>
        ${
          remarks
            ? `<p><strong>Admin Remarks:</strong> ${remarks}</p>`
            : ""
        }
        <p>Please log in to monitor bids and manage your project.</p>
        <a href="${process.env.APP_URL}/customer/my-projects"
           style="background:#16A34A;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;">
           View My Projects
        </a>
      </div>
    `
  };

  await this.transporter.sendMail(mailOptions);
}


// 1) Add this method INSIDE your EmailService class
async sendRound1BidSubmitted(customerEmail, projectTitle, sellerName, amount) {
  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: customerEmail,
    subject: `New Round 1 Bid on ${projectTitle}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px;">
        <h2 style="color:#2563EB;">New Round 1 Bid Received</h2>
        <p>Your project <strong>${projectTitle}</strong> has received a new Round 1 bid.</p>
        <p><strong>Bidder:</strong> ${sellerName}</p>
        <p><strong>Bid Amount:</strong> $${amount}</p>
        <p>Please log in to review the bid and take action.</p>
        <a href="${process.env.APP_URL}/customer/my-projects"
           style="background:#2563EB;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;">
           View My Projects
        </a>
      </div>
    `
  };

  await this.transporter.sendMail(mailOptions);
}



// 1) Add these methods INSIDE your EmailService class
async sendRound1FailedCustomer(customerEmail, projectTitle) {
  if (!customerEmail) return;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: customerEmail,
    subject: `Project Failed After Round 1 - ${projectTitle}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px;">
        <h2 style="color:#DC2626;">Project Failed After Round 1</h2>
        <p>Your project <strong>${projectTitle}</strong> has failed after Round 1.</p>
        <p>This happened because there were no eligible bids for selection.</p>
        <p>You may consider editing and resubmitting the project or creating a new one.</p>
        <a href="${process.env.APP_URL}/customer/my-projects"
           style="background:#DC2626;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;">
           View My Projects
        </a>
      </div>
    `
  };

  await this.transporter.sendMail(mailOptions);
}

async sendRound1CompletedCustomer(customerEmail, projectTitle) {
  if (!customerEmail) return;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: customerEmail,
    subject: `Round 1 Completed - ${projectTitle}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px;">
        <h2 style="color:#2563EB;">Round 1 Completed</h2>
        <p>Round 1 bidding for your project <strong>${projectTitle}</strong> has ended.</p>
        <p>The top 3 bids have been automatically selected for your review.</p>
        <p>Please log in to review the selected bids and proceed.</p>
        <a href="${process.env.APP_URL}/customer/my-projects"
           style="background:#2563EB;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;">
           Review Selected Bids
        </a>
      </div>
    `
  };

  await this.transporter.sendMail(mailOptions);
}

async sendRound1SelectedSeller(sellerEmail, projectTitle) {
  if (!sellerEmail) return;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: sellerEmail,
    subject: `Selected in Top 3 - ${projectTitle}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px;">
        <h2 style="color:#16A34A;">Selected for Customer Review</h2>
        <p>Congratulations! Your bid for <strong>${projectTitle}</strong> has been selected in the top 3.</p>
        <p>The customer will now review your bid and may mark it as defected with remarks.</p>
        <a href="${process.env.APP_URL}/seller/my-bids"
           style="background:#16A34A;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;">
           View My Bid
        </a>
      </div>
    `
  };

  await this.transporter.sendMail(mailOptions);
}

async sendRound1WaitingSeller(sellerEmail, projectTitle, queuePosition) {
  if (!sellerEmail) return;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: sellerEmail,
    subject: `Waiting Queue - ${projectTitle}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px;">
        <h2 style="color:#F59E0B;">You Are in the Waiting Queue</h2>
        <p>Your bid for <strong>${projectTitle}</strong> is currently in the waiting queue.</p>
        ${
          typeof queuePosition !== "undefined"
            ? `<p><strong>Queue Position:</strong> ${queuePosition}</p>`
            : ""
        }
        <p>You may be promoted if any of the top 3 bids are defected and not resubmitted within the allowed time.</p>
        <a href="${process.env.APP_URL}/seller/my-bids"
           style="background:#F59E0B;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;">
           View My Bids
        </a>
      </div>
    `
  };

  await this.transporter.sendMail(mailOptions);
}

async sendRound1LostSeller(sellerEmail, projectTitle) {
  if (!sellerEmail) return;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: sellerEmail,
    subject: `Bid Not Selected - ${projectTitle}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px;">
        <h2 style="color:#6B7280;">Bid Not Selected</h2>
        <p>Your bid for <strong>${projectTitle}</strong> was not selected in the top 10 after Round 1.</p>
        <p>Thank you for participating. You can explore other available projects to bid on.</p>
        <a href="${process.env.APP_URL}/seller/find-bids"
           style="background:#6B7280;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;">
           Find Other Projects
        </a>
      </div>
    `
  };

  await this.transporter.sendMail(mailOptions);
}


// 1) Add this method INSIDE your EmailService class
async sendBidDefectedSeller(sellerEmail, projectTitle, customerName, remarks) {
  if (!sellerEmail) return;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: sellerEmail,
    subject: `Your Bid Was Marked Defected - ${projectTitle}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px;">
        <h2 style="color:#F97316;">Your Bid Was Marked as Defected</h2>
        <p>Your bid on project <strong>${projectTitle}</strong> has been marked as <strong>defected</strong> by the customer${
          customerName ? ` <strong>${customerName}</strong>` : ""
        }.</p>
        ${
          remarks && remarks.trim()
            ? `<p><strong>Customer Remarks:</strong> ${remarks.trim()}</p>`
            : `<p>No additional remarks were provided.</p>`
        }
        <p>You have <strong>24 hours</strong> to resubmit your bid with corrections.</p>
        <a href="${process.env.APP_URL}/seller/my-bids"
           style="background:#F97316;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;">
           Review & Resubmit Bid
        </a>
      </div>
    `
  };

  await this.transporter.sendMail(mailOptions);
}
// 1) Add this method INSIDE your EmailService class
async sendBidResubmittedCustomer(customerEmail, projectTitle, sellerName, amount) {
  if (!customerEmail) return;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: customerEmail,
    subject: `Bid Resubmitted on ${projectTitle}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px;">
        <h2 style="color:#2563EB;">A Bid Has Been Resubmitted</h2>
        <p><strong>${sellerName}</strong> has resubmitted their bid on your project <strong>${projectTitle}</strong> after it was marked as defected.</p>
        ${
          amount
            ? `<p><strong>Updated Bid Amount:</strong> $${amount}</p>`
            : ``
        }
        <p>Please log in to review the updated bid and take action.</p>
        <a href="${process.env.APP_URL}/customer/my-projects"
           style="background:#2563EB;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;">
           Review Resubmitted Bid
        </a>
      </div>
    `
  };

  await this.transporter.sendMail(mailOptions);
}
// 1) Add these methods INSIDE your EmailService class

async sendDefectedBidExpiredSeller(sellerEmail, projectTitle) {
  if (!sellerEmail) return;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: sellerEmail,
    subject: `Resubmission Deadline Passed - ${projectTitle}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px;">
        <h2 style="color:#DC2626;">Resubmission Deadline Passed</h2>
        <p>Your defected bid on project <strong>${projectTitle}</strong> was not resubmitted within the allowed time.</p>
        <p>The bid is now marked as <strong>lost</strong>.</p>
        <p>You can explore other available projects to bid on.</p>
        <a href="${process.env.APP_URL}/seller/find-bids"
           style="background:#DC2626;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;">
           Find Other Projects
        </a>
      </div>
    `
  };

  await this.transporter.sendMail(mailOptions);
}

async sendWaitingBidPromotedSeller(sellerEmail, projectTitle) {
  if (!sellerEmail) return;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: sellerEmail,
    subject: `Promoted to Top 3 - ${projectTitle}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px;">
        <h2 style="color:#16A34A;">You Have Been Promoted</h2>
        <p>Good news! Your bid on project <strong>${projectTitle}</strong> has been promoted from the waiting queue to the <strong>top 3</strong>.</p>
        <p>The customer will now review your bid.</p>
        <a href="${process.env.APP_URL}/seller/my-bids"
           style="background:#16A34A;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;">
           View My Bid
        </a>
      </div>
    `
  };

  await this.transporter.sendMail(mailOptions);
}
// 1) Add these methods INSIDE your EmailService class

async sendSelectedForFinalRoundSeller(sellerEmail, projectTitle) {
  if (!sellerEmail) return;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: sellerEmail,
    subject: `Selected for Final Round - ${projectTitle}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px;">
        <h2 style="color:#16A34A;">Selected for Final Round</h2>
        <p>Congratulations! Your bid for <strong>${projectTitle}</strong> has been selected for the final 24-hour round.</p>
        <p>You can update your bid multiple times before the deadline.</p>
        <a href="${process.env.APP_URL}/seller/my-bids"
           style="background:#16A34A;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;">
           View My Bid
        </a>
      </div>
    `
  };

  await this.transporter.sendMail(mailOptions);
}

async sendWaitingBidLostAfterRound2Seller(sellerEmail, projectTitle) {
  if (!sellerEmail) return;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: sellerEmail,
    subject: `Project Moved to Round 2 - ${projectTitle}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px;">
        <h2 style="color:#6B7280;">Waiting Queue Bid Marked as Lost</h2>
        <p>The project <strong>${projectTitle}</strong> has moved to Round 2.</p>
        <p>Your bid, which was in the waiting queue, is now marked as <strong>lost</strong>.</p>
        <p>Thank you for participating. You can explore other projects to bid on.</p>
        <a href="${process.env.APP_URL}/seller/find-bids"
           style="background:#6B7280;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;">
           Find Other Projects
        </a>
      </div>
    `
  };

  await this.transporter.sendMail(mailOptions);
}
async sendContractInitializedCustomer(customerEmail, projectTitle) {
    const mailOptions = {
        from: process.env.EMAIL_FROM,
        to: customerEmail,
        subject: `Contract Ready for Your Project: ${projectTitle}`,
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #4F46E5;">Contract Ready</h2>
                <p>Hello,</p>
                <p>A contract has been generated for your project <strong>${projectTitle}</strong>.</p>
                <p>
                    Please log in to your Propload account, download the contract template,
                    sign it, and upload the signed copy to proceed.
                </p>
                <a href="${process.env.APP_URL}/customer/my-projects"
                   style="background: #4F46E5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; display: inline-block; margin-top: 10px;">
                    Go to My Projects
                </a>
                <p style="margin-top: 30px; color: #666; font-size: 12px;">
                    This is an automated message from Propload. Please do not reply.
                </p>
            </div>
        `
    };

    try {
        await this.transporter.sendMail(mailOptions);
        console.log('Contract initialized email sent to customer');
    } catch (error) {
        console.error('Error sending contract initialized email to customer:', error);
    }
}

async sendContractInitializedSeller(sellerEmail, projectTitle) {
    const mailOptions = {
        from: process.env.EMAIL_FROM,
        to: sellerEmail,
        subject: `You Won the Bid for: ${projectTitle} (Contract Ready)`,
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #10B981;">Contract Ready - You Won!</h2>
                <p>Congratulations!</p>
                <p>
                    Your bid has won for the project <strong>${projectTitle}</strong>, and a contract
                    has been generated.
                </p>
                <p>
                    Please wait for the customer to upload their signed contract first.
                    You will be notified when it's your turn to sign and upload.
                </p>
                <a href="${process.env.APP_URL}/seller/my-bids"
                   style="background: #10B981; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; display: inline-block; margin-top: 10px;">
                    View My Bids
                </a>
                <p style="margin-top: 30px; color: #666; font-size: 12px;">
                    This is an automated message from Propload. Please do not reply.
                </p>
            </div>
        `
    };

    try {
        await this.transporter.sendMail(mailOptions);
        console.log('Contract initialized email sent to seller');
    } catch (error) {
        console.error('Error sending contract initialized email to seller:', error);
    }
}
async sendContractCancelledCustomer(customerEmail, projectTitle) {
    const mailOptions = {
        from: process.env.EMAIL_FROM,
        to: customerEmail,
        subject: `Contract Cancelled for ${projectTitle}`,
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #DC2626;">Contract Cancelled</h2>
                <p>Hello,</p>
                <p>
                    The contract for your project <strong>${projectTitle}</strong> has been
                    <strong>cancelled</strong> due to a missed correction deadline or inactivity.
                </p>
                <p>
                    If you still want to proceed with this project, you may need to create a new project
                    or contact support for more details.
                </p>
                <a href="${process.env.APP_URL}/customer/my-projects"
                   style="background: #4B5563; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; display: inline-block; margin-top: 10px;">
                    View My Projects
                </a>
                <p style="margin-top: 30px; color: #666; font-size: 12px;">
                    This is an automated message from Propload. Please do not reply.
                </p>
            </div>
        `
    };

    try {
        await this.transporter.sendMail(mailOptions);
        console.log('Contract cancelled email sent to customer');
    } catch (error) {
        console.error('Error sending contract cancelled email to customer:', error);
    }
}

async sendContractCancelledSeller(sellerEmail, projectTitle) {
    const mailOptions = {
        from: process.env.EMAIL_FROM,
        to: sellerEmail,
        subject: `Contract Cancelled for ${projectTitle}`,
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #DC2626;">Contract Cancelled</h2>
                <p>Hello,</p>
                <p>
                    The contract for the project <strong>${projectTitle}</strong> has been
                    <strong>cancelled</strong> due to a missed correction deadline or inactivity.
                </p>
                <p>
                    You can log in to your Propload account to review your bids and look for other projects.
                </p>
                <a href="${process.env.APP_URL}/seller/my-bids"
                   style="background: #4B5563; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; display: inline-block; margin-top: 10px;">
                    View My Bids
                </a>
                <p style="margin-top: 30px; color: #666; font-size: 12px;">
                    This is an automated message from Propload. Please do not reply.
                </p>
            </div>
        `
    };

    try {
        await this.transporter.sendMail(mailOptions);
        console.log('Contract cancelled email sent to seller');
    } catch (error) {
        console.error('Error sending contract cancelled email to seller:', error);
    }
}



  // When customer first uploads signed contract (notify seller)
  async sendCustomerSignedContractToSeller(sellerEmail, projectTitle, customerName) {
    if (!sellerEmail) return;
    const mailOptions = {
      from: process.env.EMAIL_FROM,
      to: sellerEmail,
      subject: `Customer Uploaded Signed Contract - ${projectTitle}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color:#4F46E5;">Customer Signed Contract Uploaded</h2>
          <p>Hi,</p>
          <p>The customer <strong>${customerName}</strong> has uploaded the signed contract for:</p>
          <p><strong>${projectTitle}</strong></p>
          <p>Please log in to Propload to download the contract template and upload your signed copy.</p>
          <a href="${process.env.APP_URL}/seller/my-bids"
             style="background:#4F46E5;color:#fff;padding:10px 18px;border-radius:6px;
                    text-decoration:none;display:inline-block;margin-top:15px;">
            Go to My Bids
          </a>
          <p style="margin-top:20px;font-size:12px;color:#666;">This is an automated message from Propload.</p>
        </div>
      `,
    };
    try {
      await this.transporter.sendMail(mailOptions);
      console.log("✅ Email sent: Customer signed contract -> Seller");
    } catch (err) {
      console.error("❌ Error sending seller contract email:", err.message);
    }
  }
// ✅ FINAL ROUND LOST SELLER EMAIL
async sendBidLostFinalRoundSeller(sellerEmail, projectTitle) {
  if (!sellerEmail) return;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: sellerEmail,
    subject: `Final Round Result - ${projectTitle}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color:#6B7280;">Final Round Completed</h2>
        <p>The final round for the project <strong>${projectTitle}</strong> has been completed.</p>
        <p><strong> Sorry for not choosen for ${project.title}.keep trying on next project</strong></p>
        <p>Thank you for participating.</p>
        <a href="${process.env.APP_URL}/seller/find-bids"
           style="background:#6B7280;color:#fff;padding:12px 24px;border-radius:6px;
                  text-decoration:none;display:inline-block;margin-top:15px;">
          Find Other Projects
        </a>
      </div>
    `
  };

  try {
    await this.transporter.sendMail(mailOptions);
    console.log("✅ Final round lost email sent to seller");
  } catch (err) {
    console.error("❌ Error sending final round lost email:", err.message);
  }
}

  // When corrected contract is ready for admin (correction flow)
  async sendCorrectedContractReadyToAdmin(projectTitle) {
    const adminEmail = process.env.ADMIN_EMAIL;
    if (!adminEmail) return;
    const mailOptions = {
      from: process.env.EMAIL_FROM,
      to: adminEmail,
      subject: `Corrected Contract Ready for Approval - ${projectTitle}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color:#F59E0B;">Corrected Contract Ready</h2>
          <p>The customer has uploaded a corrected signed contract for:</p>
          <p><strong>${projectTitle}</strong></p>
          <p>Please log in to review and approve the contract.</p>
          <a href="${process.env.APP_URL}/admin/pending-contracts"
             style="background:#F59E0B;color:#fff;padding:10px 18px;border-radius:6px;
                    text-decoration:none;display:inline-block;margin-top:15px;">
            Review Contracts
          </a>
        </div>
      `,
    };
    try {
      await this.transporter.sendMail(mailOptions);
      console.log("✅ Email sent: Corrected contract -> Admin");
    } catch (err) {
      console.error("❌ Error sending admin corrected contract email:", err.message);
    }
  }
  // When corrected contract is ready for admin (correction flow)
  async sendsellerCorrectedContractReadyToAdmin(projectTitle) {
    const adminEmail = process.env.ADMIN_EMAIL;
    if (!adminEmail) return;
    const mailOptions = {
      from: process.env.EMAIL_FROM,
      to: adminEmail,
      subject: `Corrected Contract Ready for Approval - ${projectTitle}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color:#F59E0B;">Corrected Contract Ready</h2>
          <p>The seller has uploaded a corrected signed contract for:</p>
          <p><strong>${projectTitle}</strong></p>
          <p>Please log in to review and approve the contract.</p>
          <a href="${process.env.APP_URL}/admin/pending-contracts"
             style="background:#F59E0B;color:#fff;padding:10px 18px;border-radius:6px;
                    text-decoration:none;display:inline-block;margin-top:15px;">
            Review Contracts
          </a>
        </div>
      `,
    };
    try {
      await this.transporter.sendMail(mailOptions);
      console.log("✅ Email sent: Corrected contract -> Admin");
    } catch (err) {
      console.error("❌ Error sending admin corrected contract email:", err.message);
    }
  }
  // When customer has corrected but waiting for seller correction
  async sendCustomerCorrectedWaitingSeller(sellerEmail, projectTitle, customerName) {
    if (!sellerEmail) return;
    const mailOptions = {
      from: process.env.EMAIL_FROM,
      to: sellerEmail,
      subject: `Customer Corrected Contract - ${projectTitle}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color:#3B82F6;">Customer Corrected Contract</h2>
          <p>The customer <strong>${customerName}</strong> has uploaded a corrected contract for:</p>
          <p><strong>${projectTitle}</strong></p>
          <p>Please upload your corrected signed contract to proceed.</p>
          <a href="${process.env.APP_URL}/seller/my-bids"
             style="background:#3B82F6;color:#fff;padding:10px 18px;border-radius:6px;
                    text-decoration:none;display:inline-block;margin-top:15px;">
            Go to My Bids
          </a>
        </div>
      `,
    };
    try {
      await this.transporter.sendMail(mailOptions);
      console.log("✅ Email sent: Customer corrected -> Seller");
    } catch (err) {
      console.error("❌ Error sending seller corrected-contract email:", err.message);
    }
  }



// When seller uploads signed contract (initial) -> notify admin
async sendSellerSignedContractToAdmin(projectTitle, customerName, sellerName) {
  const adminEmail = process.env.ADMIN_EMAIL;
  if (!adminEmail) {
    console.warn("ADMIN_EMAIL not set, skipping admin email for seller signed contract");
    return;
  }

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: adminEmail,
    subject: `Contract Ready for Approval - ${projectTitle}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color:#F59E0B;">Contract Ready for Approval</h2>
        <p>Both customer and seller have uploaded signed contracts for:</p>
        <p><strong>${projectTitle}</strong></p>
        <p>
          <strong>Customer:</strong> ${customerName}<br/>
          <strong>Seller:</strong> ${sellerName}
        </p>
        <p>Please log in to Propload and review the contract for final approval.</p>
        <a href="${process.env.APP_URL}/admin/pending-contracts"
           style="background:#F59E0B;color:#fff;padding:10px 18px;border-radius:6px;
                  text-decoration:none;display:inline-block;margin-top:15px;">
          Review Contracts
        </a>
        <p style="margin-top:20px;font-size:12px;color:#666;">
          This is an automated message from Propload.
        </p>
      </div>
    `,
  };

  try {
    await this.transporter.sendMail(mailOptions);
    console.log("✅ Email sent: Seller signed contract -> Admin");
  } catch (err) {
    console.error("❌ Error sending seller signed contract email to admin:", err.message);
  }
}

// When seller corrected but waiting for customer correction
async sendSellerCorrectedWaitingCustomer(customerEmail, projectTitle, sellerName) {
  if (!customerEmail) return;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: customerEmail,
    subject: `Seller Corrected Contract - ${projectTitle}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color:#3B82F6;">Seller Corrected Contract</h2>
        <p>The seller <strong>${sellerName}</strong> has uploaded a corrected signed contract for:</p>
        <p><strong>${projectTitle}</strong></p>
        <p>Please upload your corrected signed contract (if requested) so the contract can be sent to admin.</p>
        <a href="${process.env.APP_URL}/customer/my-projects"
           style="background:#3B82F6;color:#fff;padding:10px 18px;border-radius:6px;
                  text-decoration:none;display:inline-block;margin-top:15px;">
          Go to My Projects
        </a>
      </div>
    `,
  };

  try {
    await this.transporter.sendMail(mailOptions);
    console.log("✅ Email sent: Seller corrected contract -> Customer");
  } catch (err) {
    console.error("❌ Error sending seller corrected contract email to customer:", err.message);
  }
}

// NEW: Notify admin when a new seller registers (for verification)
async sendNewSellerRegistrationToAdmin(sellerName, sellerEmail, businessName) {
  const adminEmail = process.env.ADMIN_EMAIL;
  if (!adminEmail) {
    console.warn("ADMIN_EMAIL not set; skipping new seller registration email to admin");
    return;
  }

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: adminEmail,
    subject: `New Seller Registration Pending Verification`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color:#2563EB;">New Seller Registered</h2>
        <p>A new seller has just completed registration and is pending verification.</p>
        <p>
          <strong>Name:</strong> ${sellerName || "N/A"}<br/>
          <strong>Email:</strong> ${sellerEmail || "N/A"}<br/>
          <strong>Business Name:</strong> ${businessName || "N/A"}
        </p>
        <p>Please log in to the admin panel to review and verify this seller's documents.</p>
        <a href="${process.env.APP_URL}/admin/sellers"
           style="background:#2563EB;color:#fff;padding:10px 20px;border-radius:6px;
                  text-decoration:none;display:inline-block;margin-top:15px;">
          Review Seller
        </a>
        <p style="margin-top:20px;font-size:12px;color:#666;">
          This is an automated message from Propload.
        </p>
      </div>
    `,
  };

  try {
    await this.transporter.sendMail(mailOptions);
    console.log("✅ New seller registration email sent to admin");
  } catch (err) {
    console.error("❌ Error sending new seller registration email to admin:", err.message);
  }
}

// ✅ SELLER ACCOUNT VERIFIED EMAIL
async sendSellerVerified(sellerEmail, businessName) {
  if (!sellerEmail) return;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: sellerEmail,
    subject: "Your Seller Account is Verified ✅",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color:#16A34A;">Seller Verification Successful</h2>
        <p>Dear ${businessName || "Seller"},</p>

        <p>Your seller account has been <strong>successfully verified</strong> by the admin.</p>

        <p>You now have full access to:</p>
        <ul>
          <li>Bid on live projects</li>
          <li>View project updates</li>
          <li>Upload contracts</li>
        </ul>

        <a href="${process.env.APP_URL}/seller/dashboard"
           style="background:#16A34A;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;">
          Go to Dashboard
        </a>

        <p style="margin-top: 20px; color: #666; font-size: 12px;">
          This is an automated message from Propload.
        </p>
      </div>
    `
  };

  await this.transporter.sendMail(mailOptions);
}

// Notify CUSTOMER: their contract was rejected and needs correction
async sendCustomerContractRejected(customerEmail, projectTitle, reason, deadlineHours) {
  if (!customerEmail) return;

  const hours = deadlineHours || 48;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: customerEmail,
    subject: `Contract Requires Correction - ${projectTitle}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color:#DC2626;">Contract Requires Correction</h2>
        <p>Your signed contract for <strong>${projectTitle}</strong> was reviewed by admin and needs corrections.</p>
        <p><strong>Reason:</strong> ${reason || "No detailed reason provided."}</p>
        <p>Please upload a corrected signed contract within <strong>${hours} hours</strong>.</p>
        <a href="${process.env.APP_URL}/customer/my-projects"
           style="background:#DC2626;color:#fff;padding:10px 18px;border-radius:6px;
                  text-decoration:none;display:inline-block;margin-top:15px;">
          Go to My Projects
        </a>
        <p style="margin-top:20px;font-size:12px;color:#666;">
          This is an automated message from Propload.
        </p>
      </div>
    `
  };

  try {
    await this.transporter.sendMail(mailOptions);
    console.log("✅ Email sent: Customer contract rejected");
  } catch (err) {
    console.error("❌ Error sending customer contract rejection email:", err.message);
  }
}

// Notify SELLER: their contract was rejected and needs correction
async sendSellerContractRejected(sellerEmail, projectTitle, reason, deadlineHours) {
  if (!sellerEmail) return;

  const hours = deadlineHours || 48;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: sellerEmail,
    subject: `Contract Requires Correction - ${projectTitle}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color:#DC2626;">Contract Requires Correction</h2>
        <p>Your signed contract for <strong>${projectTitle}</strong> was reviewed by admin and needs corrections.</p>
        <p><strong>Reason:</strong> ${reason || "No detailed reason provided."}</p>
        <p>Please upload a corrected signed contract within <strong>${hours} hours</strong>.</p>
        <a href="${process.env.APP_URL}/seller/my-bids"
           style="background:#DC2626;color:#fff;padding:10px 18px;border-radius:6px;
                  text-decoration:none;display:inline-block;margin-top:15px;">
          Go to My Bids
        </a>
        <p style="margin-top:20px;font-size:12px;color:#666;">
          This is an automated message from Propload.
        </p>
      </div>
    `
  };

  try {
    await this.transporter.sendMail(mailOptions);
    console.log("✅ Email sent: Seller contract rejected");
  } catch (err) {
    console.error("❌ Error sending seller contract rejection email:", err.message);
  }
}

// Notify both customer & seller when contract is approved and certificate generated
async sendContractApprovedNotification(customerEmail, sellerEmail, projectTitle, certificateUrl) {
  const recipients = [customerEmail, sellerEmail].filter(Boolean);
  if (!recipients.length) return;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: recipients.join(","),
    subject: `Contract Approved: ${projectTitle}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color:#16A34A;">Contract Approved & Project Completed</h2>
        <p>The contract for <strong>${projectTitle}</strong> has been approved by admin.</p>
        <p>The project is now marked as <strong>Active for ground work</strong> in the system.</p>
 <p>The countdown timer is started for that prject in the active project tab.</p>
  <p>You can also download customer as well as seller contract visiting the active project section</p>
        <p style="margin-top:20px;color:#666;font-size:12px;">
          This is an automated message from Propload.
        </p>
      </div>
    `,
  };

  try {
    await this.transporter.sendMail(mailOptions);
    console.log("✅ Contract approved notification email sent");
  } catch (err) {
    console.error("❌ Error sending contract approved email:", err.message);
  }
}
}
module.exports = new EmailService();
