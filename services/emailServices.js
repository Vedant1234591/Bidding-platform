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





// Add this method to EmailService class
async sendNewVendorRegistrationToAdmin(adminEmail, vendorDetails) {
  if (!adminEmail) {
    console.warn("ADMIN_EMAIL not set; skipping new vendor registration email to admin");
    return;
  }

  const {
    vendorName,
    vendorEmail,
    companyName,
    companyPhone,
    companyCity,
    companyState,
    registrationDate
  } = vendorDetails;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: adminEmail,
    subject: `New Vendor Registration Pending Verification - ${companyName}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color:#2563EB;">New Vendor Registration</h2>
        <p>A new vendor has registered and requires verification.</p>
        
        <div style="background: #f3f4f6; padding: 15px; border-radius: 8px; margin: 15px 0;">
          <p><strong>Company Name:</strong> ${companyName || 'N/A'}</p>
          <p><strong>Contact Person:</strong> ${vendorName || 'N/A'}</p>
          <p><strong>Email:</strong> ${vendorEmail || 'N/A'}</p>
          <p><strong>Phone:</strong> ${companyPhone || 'N/A'}</p>
          <p><strong>Location:</strong> ${companyCity || ''}, ${companyState || ''}</p>
          <p><strong>Registration Date:</strong> ${registrationDate || new Date().toLocaleDateString()}</p>
        </div>
        
        <p>Please log in to the admin panel to review and verify this vendor's documents.</p>
        
        <a href="${process.env.APP_URL}/admin/vendors"
           style="background:#2563EB;color:#fff;padding:10px 20px;border-radius:6px;
                  text-decoration:none;display:inline-block;margin-top:15px;">
          Review Vendor
        </a>
        
        <p style="margin-top:20px;font-size:12px;color:#666;">
          This is an automated message from Propload.
        </p>
      </div>
    `,
  };

  try {
    await this.transporter.sendMail(mailOptions);
    console.log("✅ New vendor registration email sent to admin");
  } catch (err) {
    console.error("❌ Error sending new vendor registration email to admin:", err.message);
    throw err;
  }
}


// ✅ ORDER CONFIRMATION TO SELLER (Buyer)
async sendOrderConfirmationToSeller(sellerEmail, orderDetails) {
  if (!sellerEmail) return;

  const {
    orderId,
    sellerName,
    orderDate,
    totalAmount,
    paymentId,
    items,
    orderLink
  } = orderDetails;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: sellerEmail,
    subject: `Order Confirmation - #${orderId}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color:#10B981;">Order Confirmed! 🎉</h2>
        <p>Dear ${sellerName},</p>
        <p>Thank you for your order. Your payment was successful and your order has been confirmed.</p>
        
        <div style="background: #f0f9ff; padding: 15px; border-radius: 8px; margin: 20px 0;">
          <p><strong>Order ID:</strong> #${orderId}</p>
          <p><strong>Order Date:</strong> ${orderDate}</p>
          <p><strong>Total Amount:</strong> ₹${totalAmount}</p>
          <p><strong>Payment ID:</strong> ${paymentId}</p>
          <p><strong>Status:</strong> <span style="color: #10B981; font-weight: bold;">Confirmed</span></p>
        </div>
        
        <h3 style="color:#374151; margin-top: 25px;">Order Summary</h3>
        <table style="width: 100%; border-collapse: collapse; margin: 15px 0;">
          <thead>
            <tr style="background: #f3f4f6;">
              <th style="padding: 10px; text-align: left; border-bottom: 2px solid #e5e7eb;">Product</th>
              <th style="padding: 10px; text-align: left; border-bottom: 2px solid #e5e7eb;">Vendor</th>
              <th style="padding: 10px; text-align: left; border-bottom: 2px solid #e5e7eb;">Qty</th>
              <th style="padding: 10px; text-align: left; border-bottom: 2px solid #e5e7eb;">Price</th>
              <th style="padding: 10px; text-align: left; border-bottom: 2px solid #e5e7eb;">Total</th>
            </tr>
          </thead>
          <tbody>
            ${items.map(item => `
              <tr>
                <td style="padding: 10px; border-bottom: 1px solid #e5e7eb;">${item.name}</td>
                <td style="padding: 10px; border-bottom: 1px solid #e5e7eb;">${item.vendor}</td>
                <td style="padding: 10px; border-bottom: 1px solid #e5e7eb;">${item.quantity}</td>
                <td style="padding: 10px; border-bottom: 1px solid #e5e7eb;">₹${item.price}</td>
                <td style="padding: 10px; border-bottom: 1px solid #e5e7eb;">₹${item.quantity * item.price}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        
        <p>You can track your order status from your dashboard:</p>
        <a href="${orderLink}"
           style="background:#10B981;color:#fff;padding:12px 24px;border-radius:6px;
                  text-decoration:none;display:inline-block;margin:15px 0;font-weight:bold;">
          View Order Details
        </a>
        
        <p style="margin-top: 25px; color: #6b7280; font-size: 12px;">
          This is an automated message. Please do not reply to this email.
        </p>
      </div>
    `
  };

  await this.transporter.sendMail(mailOptions);
  console.log(`✅ Order confirmation email sent to seller: ${sellerEmail}`);
}

// ✅ ORDER NOTIFICATION TO VENDOR
async sendOrderNotificationToVendor(vendorEmail, orderDetails) {
  if (!vendorEmail) return;

  const {
    orderId,
    vendorName,
    sellerName,
    sellerEmail,
    orderDate,
    items,
    vendorTotal,
    vendorDashboardLink
  } = orderDetails;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: vendorEmail,
    subject: `New Order Received - #${orderId}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color:#3B82F6;">New Order Alert! 📦</h2>
        <p>Dear ${vendorName},</p>
        <p>You have received a new order on Propload. Please prepare the items for dispatch.</p>
        
        <div style="background: #eff6ff; padding: 15px; border-radius: 8px; margin: 20px 0;">
          <p><strong>Order ID:</strong> #${orderId}</p>
          <p><strong>Buyer:</strong> ${sellerName} (${sellerEmail})</p>
          <p><strong>Order Date:</strong> ${orderDate}</p>
          <p><strong>Your Total:</strong> ₹${vendorTotal}</p>
        </div>
        
        <h3 style="color:#374151; margin-top: 25px;">Items Ordered from You</h3>
        <table style="width: 100%; border-collapse: collapse; margin: 15px 0;">
          <thead>
            <tr style="background: #f3f4f6;">
              <th style="padding: 10px; text-align: left; border-bottom: 2px solid #e5e7eb;">Product</th>
              <th style="padding: 10px; text-align: left; border-bottom: 2px solid #e5e7eb;">Quantity</th>
              <th style="padding: 10px; text-align: left; border-bottom: 2px solid #e5e7eb;">Unit Price</th>
              <th style="padding: 10px; text-align: left; border-bottom: 2px solid #e5e7eb;">Total</th>
            </tr>
          </thead>
          <tbody>
            ${items.map(item => `
              <tr>
                <td style="padding: 10px; border-bottom: 1px solid #e5e7eb;">${item.product}</td>
                <td style="padding: 10px; border-bottom: 1px solid #e5e7eb;">${item.quantity}</td>
                <td style="padding: 10px; border-bottom: 1px solid #e5e7eb;">₹${item.price}</td>
                <td style="padding: 10px; border-bottom: 1px solid #e5e7eb;">₹${item.total}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        
        <p>Please log in to your vendor dashboard to view order details and update status:</p>
        <a href="${vendorDashboardLink}"
           style="background:#3B82F6;color:#fff;padding:12px 24px;border-radius:6px;
                  text-decoration:none;display:inline-block;margin:15px 0;font-weight:bold;">
          Go to Vendor Dashboard
        </a>
        
        <div style="margin-top: 25px; padding: 15px; background: #f0f9ff; border-radius: 6px;">
          <p style="margin: 0; color: #374151; font-size: 14px;">
            <strong>Important:</strong> Please ensure timely dispatch of the items as per Propload's delivery guidelines.
          </p>
        </div>
        
        <p style="margin-top: 25px; color: #6b7280; font-size: 12px;">
          This is an automated notification from Propload.
        </p>
      </div>
    `
  };

  await this.transporter.sendMail(mailOptions);
  console.log(`✅ Order notification email sent to vendor: ${vendorEmail}`);
}

// ✅ ORDER NOTIFICATION TO ADMIN
async sendOrderNotificationToAdmin(adminEmail, orderDetails) {
  if (!adminEmail) return;

  const {
    orderId,
    sellerName,
    sellerEmail,
    totalAmount,
    paymentId,
    orderDate,
    numberOfItems,
    numberOfVendors,
    orderLink
  } = orderDetails;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: adminEmail,
    subject: `New Order Placed - #${orderId}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color:#8B5CF6;">New Order Notification 🔔</h2>
        <p>A new order has been successfully placed on Propload.</p>
        
        <div style="background: #f5f3ff; padding: 15px; border-radius: 8px; margin: 20px 0;">
          <p><strong>Order ID:</strong> #${orderId}</p>
          <p><strong>Customer:</strong> ${sellerName} (${sellerEmail})</p>
          <p><strong>Order Date:</strong> ${orderDate}</p>
          <p><strong>Total Amount:</strong> ₹${totalAmount}</p>
          <p><strong>Payment ID:</strong> ${paymentId}</p>
          <p><strong>Items:</strong> ${numberOfItems}</p>
          <p><strong>Vendors Involved:</strong> ${numberOfVendors}</p>
          <p><strong>Status:</strong> <span style="color: #10B981; font-weight: bold;">Paid & Processing</span></p>
        </div>
        
        <p>You can view the complete order details in the admin panel:</p>
        <a href="${orderLink}"
           style="background:#8B5CF6;color:#fff;padding:12px 24px;border-radius:6px;
                  text-decoration:none;display:inline-block;margin:15px 0;font-weight:bold;">
          View Order in Admin Panel
        </a>
        
        <p style="margin-top: 25px; color: #6b7280; font-size: 12px;">
          This is an automated notification for admin monitoring.
        </p>
      </div>
    `
  };

  await this.transporter.sendMail(mailOptions);
  console.log(`✅ Order notification email sent to admin: ${adminEmail}`);
}

// ✅ PAYMENT TO VENDOR EMAIL
async sendPaymentToVendor(vendorEmail, details) {
  if (!vendorEmail) return;

  const {
    orderId,
    vendorName,
    amount,
    transactionId,
    paymentDate,
    adminNote
  } = details;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: vendorEmail,
    subject: `Payment Received - Order #${orderId}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color:#10B981;">Payment Received 💰</h2>
        <p>Dear ${vendorName},</p>
        
        <div style="background: #f0f9ff; padding: 15px; border-radius: 8px; margin: 20px 0;">
          <p><strong>Order ID:</strong> #${orderId}</p>
          <p><strong>Amount:</strong> ₹${amount}</p>
          <p><strong>Transaction ID:</strong> ${transactionId}</p>
          <p><strong>Payment Date:</strong> ${paymentDate}</p>
          <p><strong>Status:</strong> <span style="color:#10B981; font-weight:bold;">Completed</span></p>
        </div>
        
        <p>Payment has been successfully processed to your account.</p>
        
        <div style="background: #f9fafb; padding: 12px; border-radius: 6px; margin: 15px 0;">
          <p style="margin: 0; color: #374151; font-size: 14px;">
            <strong>Note:</strong> ${adminNote || 'Payment processed by admin'}
          </p>
        </div>
        
        <p style="color:#6b7280; font-size: 12px; margin-top: 20px;">
          This is an automated payment notification from Propload.
        </p>
      </div>
    `
  };

  await this.transporter.sendMail(mailOptions);
  console.log(`✅ Payment email sent to vendor: ${vendorEmail}`);
}

// ✅ VENDOR PAYMENT NOTIFICATION TO SELLER
async sendVendorPaymentNotificationToSeller(sellerEmail, details) {
  if (!sellerEmail) return;

  const {
    orderId,
    sellerName,
    vendorName,
    amount,
    transactionId,
    paymentDate
  } = details;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: sellerEmail,
    subject: `Vendor Payment Processed - Order #${orderId}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h3 style="color:#3B82F6;">Vendor Payment Processed</h3>
        <p>Dear ${sellerName},</p>
        
        <p>Admin has processed payment to vendor for your order.</p>
        
        <div style="background: #eff6ff; padding: 12px; border-radius: 6px; margin: 15px 0;">
          <p><strong>Order:</strong> #${orderId}</p>
          <p><strong>Vendor:</strong> ${vendorName}</p>
          <p><strong>Amount:</strong> ₹${amount}</p>
          <p><strong>Transaction ID:</strong> ${transactionId}</p>
          <p><strong>Date:</strong> ${paymentDate}</p>
        </div>
        
        <p style="color:#6b7280; font-size: 12px;">
          This is a notification for your records.
        </p>
      </div>
    `
  };

  await this.transporter.sendMail(mailOptions);
  console.log(`✅ Vendor payment notification email sent to seller: ${sellerEmail}`);
}

// ✅ REFUND TO SELLER EMAIL
async sendRefundToSeller(sellerEmail, details) {
  if (!sellerEmail) return;

  const {
    orderId,
    sellerName,
    amount,
    transactionId,
    refundDate,
    adminNote
  } = details;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: sellerEmail,
    subject: `Refund Processed - Order #${orderId}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color:#10B981;">Refund Processed 💰</h2>
        <p>Dear ${sellerName},</p>
        
        <div style="background: #f0f9ff; padding: 15px; border-radius: 8px; margin: 20px 0;">
          <p><strong>Order ID:</strong> #${orderId}</p>
          <p><strong>Refund Amount:</strong> ₹${amount}</p>
          <p><strong>Transaction ID:</strong> ${transactionId}</p>
          <p><strong>Refund Date:</strong> ${refundDate}</p>
          <p><strong>Status:</strong> <span style="color:#10B981; font-weight:bold;">Completed</span></p>
        </div>
        
        <p>Your refund has been successfully processed to your original payment method.</p>
        
        <div style="background: #f9fafb; padding: 12px; border-radius: 6px; margin: 15px 0;">
          <p style="margin: 0; color: #374151; font-size: 14px;">
            <strong>Note:</strong> ${adminNote || 'Refund processed by admin'}
          </p>
        </div>
        
        <p style="color:#6b7280; font-size: 12px; margin-top: 20px;">
          This is an automated refund notification from Propload.
        </p>
      </div>
    `
  };

  await this.transporter.sendMail(mailOptions);
  console.log(`✅ Refund email sent to seller: ${sellerEmail}`);
}

// ✅ ORDER REFUNDED NOTIFICATION TO VENDOR
async sendOrderRefundedToVendor(vendorEmail, details) {
  if (!vendorEmail) return;

  const {
    orderId,
    vendorName,
    sellerName,
    amount,
    transactionId,
    refundDate,
    reason
  } = details;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: vendorEmail,
    subject: `Order Refunded - #${orderId}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h3 style="color:#6B7280;">Order Refunded</h3>
        <p>Dear ${vendorName},</p>
        
        <p>The following order has been refunded to the seller:</p>
        
        <div style="background: #f3f4f6; padding: 12px; border-radius: 6px; margin: 15px 0;">
          <p><strong>Order:</strong> #${orderId}</p>
          <p><strong>Seller:</strong> ${sellerName}</p>
          <p><strong>Refund Amount:</strong> ₹${amount}</p>
          <p><strong>Transaction ID:</strong> ${transactionId}</p>
          <p><strong>Refund Date:</strong> ${refundDate}</p>
          <p><strong>Reason:</strong> ${reason || 'Order declined'}</p>
        </div>
        
        <p style="color:#6b7280; font-size: 12px;">
          This is a notification for your records.
        </p>
      </div>
    `
  };

  await this.transporter.sendMail(mailOptions);
  console.log(`✅ Order refunded notification email sent to vendor: ${vendorEmail}`);
}








// ✅ VENDOR REACHED NOTIFICATION TO ADMIN (SHORT)
async sendVendorReachedToAdmin(adminEmail, details) {
  if (!adminEmail) return;

  const {
    orderId,
    vendorName,
    sellerName,
    time
  } = details;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: adminEmail,
    subject: `Vendor Reached - Order #${orderId}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h3 style="color:#4B5563;">Vendor Reached Delivery Address</h3>
        
        <div style="background: #f9fafb; padding: 10px; border-radius: 6px; margin: 15px 0;">
          <p><strong>Order:</strong> #${orderId}</p>
          <p><strong>Vendor:</strong> ${vendorName}</p>
          <p><strong>Seller:</strong> ${sellerName}</p>
          <p><strong>Time:</strong> ${time}</p>
        </div>
        
        <p style="color:#6B7280; font-size: 12px; margin-top: 20px;">
          Vendor has acknowledged order and reached at delivery address.
        </p>
      </div>
    `
  };

  try {
    await this.transporter.sendMail(mailOptions);
    console.log(`✅ Vendor reached email sent to admin: ${adminEmail}`);
  } catch (err) {
    console.error(`❌ Error sending vendor reached email to admin:`, err.message);
    throw err;
  }
}


// ✅ ORDER ACCEPTED EMAIL TO VENDOR
async sendOrderAcceptedToVendor(vendorEmail, details) {
  if (!vendorEmail) return;

  const {
    orderId,
    vendorName,
    sellerName,
    totalAmount,
    decisionTime,
    orderLink
  } = details;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: vendorEmail,
    subject: `Order Accepted - #${orderId}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h3 style="color:#10B981;">Order Accepted ✅</h3>
        
        <div style="background: #f0f9ff; padding: 10px; border-radius: 6px; margin: 15px 0;">
          <p><strong>Order:</strong> #${orderId}</p>
          <p><strong>Seller:</strong> ${sellerName}</p>
          <p><strong>Total:</strong> ₹${totalAmount}</p>
          <p><strong>Accepted At:</strong> ${decisionTime}</p>
        </div>
        
        <p>Seller accepted your acknowledgment. Proceed with delivery.</p>
        
        <a href="${orderLink}"
           style="background:#10B981;color:#fff;padding:8px 16px;border-radius:4px;text-decoration:none;font-size:14px;">
           View Order
        </a>
      </div>
    `
  };

  await this.transporter.sendMail(mailOptions);
  console.log(`✅ Order accepted email sent to vendor: ${vendorEmail}`);
}

// ✅ ORDER ACCEPTED EMAIL TO ADMIN
async sendOrderAcceptedToAdmin(adminEmail, details) {
  if (!adminEmail) return;

  const {
    orderId,
    vendorName,
    sellerName,
    decisionTime
  } = details;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: adminEmail,
    subject: `Order Accepted - #${orderId}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h3 style="color:#10B981;">Order Accepted</h3>
        
        <div style="background: #f0f9ff; padding: 10px; border-radius: 6px; margin: 15px 0;">
          <p><strong>Order:</strong> #${orderId}</p>
          <p><strong>Vendor:</strong> ${vendorName}</p>
          <p><strong>Seller:</strong> ${sellerName}</p>
          <p><strong>Time:</strong> ${decisionTime}</p>
        </div>
        
        <p>Seller accepted vendor acknowledgment.</p>
      </div>
    `
  };

  await this.transporter.sendMail(mailOptions);
  console.log(`✅ Order accepted email sent to admin: ${adminEmail}`);
}

// ✅ ORDER DECLINED EMAIL TO VENDOR
async sendOrderDeclinedToVendor(vendorEmail, details) {
  if (!vendorEmail) return;

  const {
    orderId,
    vendorName,
    sellerName,
    totalAmount,
    decisionTime,
    orderLink
  } = details;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: vendorEmail,
    subject: `Order Declined - #${orderId}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h3 style="color:#DC2626;">Order Declined ❌</h3>
        
        <div style="background: #fef2f2; padding: 10px; border-radius: 6px; margin: 15px 0;">
          <p><strong>Order:</strong> #${orderId}</p>
          <p><strong>Seller:</strong> ${sellerName}</p>
          <p><strong>Amount:</strong> ₹${totalAmount}</p>
          <p><strong>Declined At:</strong> ${decisionTime}</p>
        </div>
        
        <p>Seller declined your acknowledgment. Order cancelled.</p>
        
        <a href="${orderLink}"
           style="background:#DC2626;color:#fff;padding:8px 16px;border-radius:4px;text-decoration:none;font-size:14px;">
           View Orders
        </a>
      </div>
    `
  };

  await this.transporter.sendMail(mailOptions);
  console.log(`✅ Order declined email sent to vendor: ${vendorEmail}`);
}

// ✅ ORDER DECLINED EMAIL TO ADMIN
async sendOrderDeclinedToAdmin(adminEmail, details) {
  if (!adminEmail) return;

  const {
    orderId,
    vendorName,
    sellerName,
    decisionTime
  } = details;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: adminEmail,
    subject: `Order Declined - #${orderId}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h3 style="color:#DC2626;">Order Declined</h3>
        
        <div style="background: #fef2f2; padding: 10px; border-radius: 6px; margin: 15px 0;">
          <p><strong>Order:</strong> #${orderId}</p>
          <p><strong>Vendor:</strong> ${vendorName}</p>
          <p><strong>Seller:</strong> ${sellerName}</p>
          <p><strong>Time:</strong> ${decisionTime}</p>
        </div>
        
        <p>Seller declined vendor acknowledgment.</p>
      </div>
    `
  };

  await this.transporter.sendMail(mailOptions);
  console.log(`✅ Order declined email sent to admin: ${adminEmail}`);
}
// ✅ ORDER ACKNOWLEDGMENT NOTIFICATION TO SELLER
async sendOrderAcknowledgmentToSeller(sellerEmail, acknowledgmentDetails) {
  if (!sellerEmail) return;

  const {
    orderId,
    sellerName,
    vendorName,
    vendorEmail,
    acknowledgmentTime,
    items,
    totalQuantity,
    totalAmount,
    decisionDeadline,
    orderLink
  } = acknowledgmentDetails;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: sellerEmail,
    subject: `Action Required: Vendor Acknowledged Order #${orderId}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color:#F59E0B;">Vendor Acknowledged Your Order 🛒</h2>
        <p>Dear ${sellerName},</p>
        
        <p>A vendor has acknowledged your order and is ready to process it. You need to Accept or Reject this acknowledgment within <strong>24 hours</strong>.</p>
        
        <div style="background: #fffbeb; padding: 15px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #F59E0B;">
          <p><strong>Order ID:</strong> #${orderId}</p>
          <p><strong>Vendor:</strong> ${vendorName}</p>
          <p><strong>Vendor Email:</strong> ${vendorEmail}</p>
          <p><strong>Acknowledgment Time:</strong> ${acknowledgmentTime}</p>
          <p><strong>Decision Deadline:</strong> ${decisionDeadline}</p>
          <p><strong>Total Items:</strong> ${items.length}</p>
          <p><strong>Total Quantity:</strong> ${totalQuantity}</p>
          <p><strong>Total Amount:</strong> ₹${totalAmount}</p>
        </div>
        
        <h3 style="color:#374151; margin-top: 25px;">Items from this Vendor</h3>
        <table style="width: 100%; border-collapse: collapse; margin: 15px 0;">
          <thead>
            <tr style="background: #f3f4f6;">
              <th style="padding: 10px; text-align: left; border-bottom: 2px solid #e5e7eb;">Product</th>
              <th style="padding: 10px; text-align: left; border-bottom: 2px solid #e5e7eb;">Quantity</th>
              <th style="padding: 10px; text-align: left; border-bottom: 2px solid #e5e7eb;">Unit Price</th>
              <th style="padding: 10px; text-align: left; border-bottom: 2px solid #e5e7eb;">Total</th>
            </tr>
          </thead>
          <tbody>
            ${items.map(item => `
              <tr>
                <td style="padding: 10px; border-bottom: 1px solid #e5e7eb;">${item.productName}</td>
                <td style="padding: 10px; border-bottom: 1px solid #e5e7eb;">${item.quantity}</td>
                <td style="padding: 10px; border-bottom: 1px solid #e5e7eb;">₹${item.price}</td>
                <td style="padding: 10px; border-bottom: 1px solid #e5e7eb;">₹${item.total}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        
        <div style="background: #dbeafe; padding: 15px; border-radius: 8px; margin: 20px 0;">
          <p style="margin: 0; color: #1e40af; font-weight: bold;">
            ⏰ <strong>Action Required:</strong> Please make your decision within 24 hours.
          </p>
        </div>
        
        <a href="${orderLink}"
           style="background:#F59E0B;color:#fff;padding:12px 24px;border-radius:6px;
                  text-decoration:none;display:inline-block;margin:15px 0;font-weight:bold;">
          Go to Order & Make Decision
        </a>
        
        <div style="margin-top: 25px; padding: 15px; background: #f9fafb; border-radius: 6px;">
          <p style="margin: 0; color: #374151; font-size: 14px;">
            <strong>What happens next?</strong><br>
            • If you <strong>Accept</strong>: Vendor will proceed with order processing<br>
            • If you <strong>Reject</strong>: Vendor's items will be removed from order<br>
            • If <strong>No decision in 24 hours</strong>: Auto-reject after deadline
          </p>
        </div>
        
        <p style="margin-top: 25px; color: #6b7280; font-size: 12px;">
          This is an automated notification from Propload.
        </p>
      </div>
    `
  };

  try {
    await this.transporter.sendMail(mailOptions);
    console.log(`✅ Order acknowledgment email sent to seller: ${sellerEmail}`);
  } catch (err) {
    console.error(`❌ Error sending acknowledgment email to ${sellerEmail}:`, err.message);
    throw err;
  }
}







// ✅ VENDOR VERIFIED EMAIL
async sendVendorVerified(vendorEmail, vendorDetails) {
  if (!vendorEmail) return;

  const {
    vendorName,
    companyName,
    verifiedBy,
    verificationDate,
    loginUrl
  } = vendorDetails;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: vendorEmail,
    subject: "Your Vendor Account is Verified ✅ - Propload",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color:#16A34A;">Vendor Verification Successful!</h2>
        
        <p>Dear ${vendorName || 'Vendor'},</p>
        
        <p>We are pleased to inform you that your vendor account has been <strong>successfully verified</strong> by our admin team.</p>
        
        <div style="background: #f0f9ff; border-left: 4px solid #3b82f6; padding: 15px; margin: 20px 0; border-radius: 4px;">
          <p><strong>Account Details:</strong></p>
          <p>• Company: <strong>${companyName || 'N/A'}</strong></p>
          <p>• Verified By: ${verifiedBy || 'Admin'}</p>
          <p>• Verification Date: ${verificationDate || new Date().toLocaleDateString()}</p>
          <p>• Status: <span style="color: #16A34A; font-weight: bold;">ACTIVE</span></p>
        </div>
        
        <p>You now have full access to:</p>
        <ul style="line-height: 1.8;">
          <li>📋 View and manage vendor dashboard</li>
          <li>🏗️ Access project listings</li>
          <li>📝 Submit proposals and bids</li>
          <li>📊 Track your project status</li>
          <li>📄 Manage documents and contracts</li>
        </ul>
        
        <p>To get started, please log in to your vendor dashboard:</p>
        
        <a href="${loginUrl || process.env.APP_URL + '/vendor/dashboard'}"
           style="background:#16A34A;color:#fff;padding:12px 24px;border-radius:6px;
                  text-decoration:none;display:inline-block;margin:15px 0;font-weight:bold;">
          Go to Vendor Dashboard
        </a>
        
        <div style="margin-top: 25px; padding: 15px; background: #f9fafb; border-radius: 6px; border: 1px solid #e5e7eb;">
          <p style="margin: 0; color: #374151; font-size: 14px;">
            <strong>Need Help?</strong><br>
            If you have any questions or need assistance, please contact our support team at 
            <a href="mailto:support@propload.in" style="color: #2563EB;">support@propload.in</a>
          </p>
        </div>
        
        <p style="margin-top: 25px; color: #6b7280; font-size: 12px; text-align: center;">
          This is an automated message from Propload. Please do not reply to this email.<br>
          © ${new Date().getFullYear()} Propload. All rights reserved.
        </p>
      </div>
    `
  };

  try {
    await this.transporter.sendMail(mailOptions);
    console.log(`✅ Vendor verification email sent to: ${vendorEmail}`);
  } catch (err) {
    console.error(`❌ Error sending vendor verification email to ${vendorEmail}:`, err.message);
    throw err;
  }
}



// ✅ ORDER SHIPPED EMAIL TO SELLER
async sendOrderShippedToSeller(sellerEmail, details) {
  if (!sellerEmail) return;

  const {
    orderId,
    sellerName,
    shippingTime,
    warehouseLocation,
    items,
    notes,
    orderLink
  } = details;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: sellerEmail,
    subject: `Order Shipped - #${orderId}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color:#3B82F6;">Your Order Has Been Shipped! 🚚</h2>
        <p>Dear ${sellerName},</p>
        
        <p>Great news! Your order has been shipped from the warehouse and is now on its way to you.</p>
        
        <div style="background: #eff6ff; padding: 15px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #3B82F6;">
          <p><strong>Order ID:</strong> #${orderId}</p>
          <p><strong>Shipped From:</strong> ${warehouseLocation}</p>
          <p><strong>Shipping Time:</strong> ${shippingTime}</p>
          <p><strong>Status:</strong> <span style="color:#3B82F6; font-weight:bold;">Shipped</span></p>
          ${notes ? `<p><strong>Notes:</strong> ${notes}</p>` : ''}
        </div>
        
        <h3 style="color:#374151; margin-top: 25px;">Shipped Items</h3>
        <table style="width: 100%; border-collapse: collapse; margin: 15px 0;">
          <thead>
            <tr style="background: #f3f4f6;">
              <th style="padding: 10px; text-align: left; border-bottom: 2px solid #e5e7eb;">Product</th>
              <th style="padding: 10px; text-align: left; border-bottom: 2px solid #e5e7eb;">Quantity</th>
              <th style="padding: 10px; text-align: left; border-bottom: 2px solid #e5e7eb;">Status</th>
            </tr>
          </thead>
          <tbody>
            ${items.map(item => `
              <tr>
                <td style="padding: 10px; border-bottom: 1px solid #e5e7eb;">${item.productName}</td>
                <td style="padding: 10px; border-bottom: 1px solid #e5e7eb;">${item.quantity}</td>
                <td style="padding: 10px; border-bottom: 1px solid #e5e7eb;">
                  <span style="color:#3B82F6; font-weight:bold;">Shipped</span>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        
        <p>The vendor will provide location updates as they move closer to your delivery address.</p>
        
        <a href="${orderLink}"
           style="background:#3B82F6;color:#fff;padding:12px 24px;border-radius:6px;
                  text-decoration:none;display:inline-block;margin:15px 0;font-weight:bold;">
          Track Your Order
        </a>
        
        <div style="margin-top: 25px; padding: 15px; background: #f9fafb; border-radius: 6px;">
          <p style="margin: 0; color: #374151; font-size: 14px;">
            <strong>What's Next?</strong><br>
            • The vendor will provide location updates<br>
            • You'll receive a notification when the order is out for delivery<br>
            • Be prepared to accept the delivery at your address
          </p>
        </div>
        
        <p style="margin-top: 25px; color: #6b7280; font-size: 12px;">
          This is an automated shipping notification from Propload.
        </p>
      </div>
    `
  };

  try {
    await this.transporter.sendMail(mailOptions);
    console.log(`✅ Order shipped email sent to seller: ${sellerEmail}`);
  } catch (err) {
    console.error(`❌ Error sending order shipped email:`, err.message);
    throw err;
  }
}

// ✅ VENDOR LOCATION UPDATE EMAIL TO SELLER
async sendVendorLocationUpdateToSeller(sellerEmail, details) {
  if (!sellerEmail) return;

  const {
    orderId,
    sellerName,
    location,
    updateTime,
    notes,
    orderLink
  } = details;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: sellerEmail,
    subject: `Vendor Location Update - Order #${orderId}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h3 style="color:#8B5CF6;">Vendor Location Update 📍</h3>
        <p>Dear ${sellerName},</p>
        
        <p>The vendor has updated their current location for your order.</p>
        
        <div style="background: #f5f3ff; padding: 12px; border-radius: 6px; margin: 15px 0; border-left: 4px solid #8B5CF6;">
          <p><strong>Order:</strong> #${orderId}</p>
          <p><strong>Current Location:</strong> ${location}</p>
          <p><strong>Update Time:</strong> ${updateTime}</p>
          ${notes ? `<p><strong>Notes:</strong> ${notes}</p>` : ''}
        </div>
        
        <p>The vendor is en route to your delivery address.</p>
        
        <a href="${orderLink}"
           style="background:#8B5CF6;color:#fff;padding:8px 16px;border-radius:4px;
                  text-decoration:none;display:inline-block;margin:10px 0;font-size:14px;">
          View Order Details
        </a>
        
        <p style="color:#6b7280; font-size: 12px; margin-top: 20px;">
          This is an automated location update from Propload.
        </p>
      </div>
    `
  };

  try {
    await this.transporter.sendMail(mailOptions);
    console.log(`✅ Vendor location update email sent to seller: ${sellerEmail}`);
  } catch (err) {
    console.error(`❌ Error sending location update email:`, err.message);
    throw err;
  }
}

// ✅ OUT FOR DELIVERY EMAIL TO SELLER
async sendOutForDeliveryToSeller(sellerEmail, details) {
  if (!sellerEmail) return;

  const {
    orderId,
    sellerName,
    eta,
    outForDeliveryTime,
    notes,
    orderLink
  } = details;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: sellerEmail,
    subject: `Order Out for Delivery! - #${orderId}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color:#10B981;">Your Order is Out for Delivery! 🚚</h2>
        <p>Dear ${sellerName},</p>
        
        <p>Exciting news! Your order is now out for delivery and will reach you soon.</p>
        
        <div style="background: #f0f9ff; padding: 15px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #10B981;">
          <p><strong>Order ID:</strong> #${orderId}</p>
          <p><strong>Estimated Arrival:</strong> ${eta}</p>
          <p><strong>Marked Out for Delivery At:</strong> ${outForDeliveryTime}</p>
          <p><strong>Status:</strong> <span style="color:#10B981; font-weight:bold;">Out for Delivery</span></p>
          ${notes ? `<p><strong>Notes:</strong> ${notes}</p>` : ''}
        </div>
        
        <div style="background: #ecfdf5; padding: 15px; border-radius: 8px; margin: 20px 0;">
          <p style="margin: 0; color: #065f46; font-weight: bold;">
            📦 <strong>Get Ready for Delivery:</strong>
          </p>
          <ul style="margin: 10px 0 0 20px; color: #065f46;">
            <li>Keep your phone accessible</li>
            <li>Be available at the delivery address</li>
            <li>Have any required identification ready</li>
          </ul>
        </div>
        
        <p>The vendor will reach your location shortly to get acknowledgment for the delivery.</p>
        
        <a href="${orderLink}"
           style="background:#10B981;color:#fff;padding:12px 24px;border-radius:6px;
                  text-decoration:none;display:inline-block;margin:15px 0;font-weight:bold;">
          View Order & Prepare for Delivery
        </a>
        
        <p style="margin-top: 25px; color: #6b7280; font-size: 12px;">
          This is an automated delivery notification from Propload.
        </p>
      </div>
    `
  };

  try {
    await this.transporter.sendMail(mailOptions);
    console.log(`✅ Out for delivery email sent to seller: ${sellerEmail}`);
  } catch (err) {
    console.error(`❌ Error sending out for delivery email:`, err.message);
    throw err;
  }
}

// ✅ VENDOR REACHED LOCATION EMAIL TO SELLER
async sendVendorReachedLocationToSeller(sellerEmail, details) {
  if (!sellerEmail) return;

  const {
    orderId,
    sellerName,
    vendorName,
    reachedTime,
    orderLink
  } = details;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: sellerEmail,
    subject: `Vendor Has Reached Your Location - Order #${orderId}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color:#F59E0B;">Vendor Has Reached Your Location! 🏠</h2>
        <p>Dear ${sellerName},</p>
        
        <p>The vendor <strong>${vendorName}</strong> has reached your delivery location with your order.</p>
        
        <div style="background: #fffbeb; padding: 15px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #F59E0B;">
          <p><strong>Order ID:</strong> #${orderId}</p>
          <p><strong>Vendor:</strong> ${vendorName}</p>
          <p><strong>Reached At:</strong> ${reachedTime}</p>
          <p><strong>Status:</strong> <span style="color:#F59E0B; font-weight:bold;">Ready for Acknowledgment</span></p>
        </div>
        
        <div style="background: #fef3c7; padding: 15px; border-radius: 8px; margin: 20px 0;">
          <p style="margin: 0; color: #92400e; font-weight: bold;">
            ⚠️ <strong>Action Required:</strong>
          </p>
          <p style="margin: 10px 0 0 0; color: #92400e;">
            The vendor is waiting for your acknowledgment. Please:
          </p>
          <ul style="margin: 10px 0 0 20px; color: #92400e;">
            <li>Meet the vendor at your delivery location</li>
            <li>Verify the items received</li>
            <li>Accept or decline the order acknowledgment</li>
          </ul>
        </div>
        
        <p>You have <strong>24 hours</strong> to make your decision. The vendor will be waiting for your acknowledgment.</p>
        
        <a href="${orderLink}"
           style="background:#F59E0B;color:#fff;padding:12px 24px;border-radius:6px;
                  text-decoration:none;display:inline-block;margin:15px 0;font-weight:bold;">
          Go to Order & Acknowledge
        </a>
        
        <div style="margin-top: 25px; padding: 15px; background: #f9fafb; border-radius: 6px;">
          <p style="margin: 0; color: #374151; font-size: 14px;">
            <strong>What happens next?</strong><br>
            • If you <strong>Accept</strong>: Vendor will complete delivery and payment will be processed<br>
            • If you <strong>Decline</strong>: Order will be cancelled and refund initiated<br>
            • If <strong>No decision in 24 hours</strong>: Auto-reject after deadline
          </p>
        </div>
        
        <p style="margin-top: 25px; color: #6b7280; font-size: 12px;">
          This is an automated delivery notification from Propload.
        </p>
      </div>
    `
  };

  try {
    await this.transporter.sendMail(mailOptions);
    console.log(`✅ Vendor reached location email sent to seller: ${sellerEmail}`);
  } catch (err) {
    console.error(`❌ Error sending vendor reached location email:`, err.message);
    throw err;
  }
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
        <p><strong> Sorry for not choosen for ${project.Title}.keep trying on next project</strong></p>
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
