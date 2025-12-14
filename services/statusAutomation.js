const cron = require('node-cron');
const Project = require('../models/Project');
const Bid = require('../models/Bid');
const Contract = require('../models/Contract');
const User = require('../models/User');
const Notice = require('../models/Notice');
const Agreement = require('../models/Agreement');
const PDFGenerator = require('../services/pdfGenerator');
const EmailService = require("./emailServices");

class StatusAutomationService {
    constructor() {
        this.isRunning = false;
    }

    // ==================== CORE AUTOMATION METHOD ====================
    async updateAllProjectStatuses() {
        try {
           
            const now = new Date();
            
            let results = {
                autoSubmitted: 0,
                draftedToActive: 0,
                biddingStarted: 0,
                biddingClosed: 0,
                winnersSelected: 0,
                bidsUpdated: 0,
                contractsCreated: 0,
                contractsCompleted: 0,
                projectsCompleted: 0,
                certificatesGenerated: 0,
                expiredProjects: 0,
                validationErrors: 0,
                round1Completed: 0,
                round2Completed: 0,
                contractsCancelled: 0,
                projectsFailed: 0,
                adminApproved: 0,
                agreementsCreated: 0,
                defectedExpired: 0,
                waitingPromoted: 0
            };

            
            // 🔄 PHASE 3: Bidding Rounds Management
            await this.manageBiddingRounds(results, now);
            
            // 🔄 PHASE 4: Handle Expired Resubmissions
            await this.handleExpiredResubmissions(results, now);
            
            // 🔄 PHASE 5: Contract Management
            await this.manageContracts(results, now);
            
           
            
            // 🔄 PHASE 7: Cleanup Expired Projects
            await this.cleanupExpiredProjects(results, now);

      
            Object.entries(results).forEach(([key, value]) => {
                if (value > 0) {
                    console.log(`📈 ${key}: ${value}`);
                }
            });
            
      
            return results;

        } catch (error) {
          
            throw error;
        }
    }




    
    // ==================== BIDDING ROUNDS MANAGEMENT ====================
    async manageBiddingRounds(results, now) {
        try {
         
            
            // 🎯 PHASE 1: Process Round 1 Completion
            await this.processRound1Completion(results, now);
            
        
            
            // 🎯 PHASE 3: Process Round 2 Completion & Winner Selection
            await this.processRound2Completion(results, now);

        } catch (error) {
       
        }
    }

   
 




    // ==================== ROUND 1 COMPLETION ====================
// ==================== ROUND 1 COMPLETION ====================
// 2) Updated processRound1Completion with notices + emails
async processRound1Completion(results, now) {
  try {
    const round1Projects = await Project.find({
      'biddingRounds.currentRound': 1,
      'biddingRounds.round1.status': 'active',
      'biddingRounds.round1.endDate': { $lte: now },
      'biddingRounds.round1.autoSelectionCompleted': { $ne: true }
    }).populate('customer', 'name email');


    for (const project of round1Projects) {
      try {
     
        
        const bidCount = await Bid.countDocuments({ 
          project: project._id,
          $or: [
            { round: 1 },
            { round: { $exists: false } }
          ]
        });
        
      
        
        if (bidCount === 0) {
      
          project.status = 'failed';
          project.biddingRounds.round1.status = 'completed';
          project.biddingRounds.round1Completed = true;
          project.biddingRounds.currentRound = 1.5;
          await project.save();
          results.projectsFailed++;

          // Notice for failed project
          await this.createNotice(
            `Project Failed - ${project.title}`,
            'The project failed because there were no eligible bids for Round 1 selection.',
            'customer',
            'error',
            project.customer._id
          );

          // Email to customer about failure
          await EmailService.sendRound1FailedCustomer(
            project.customer.email,
            project.title
          );

          continue;
        }
        
        // Complete Round 1 via project method
        await project.completeRound1();
        
        // Reload project to get updated status
        const updatedProject = await Project.findById(project._id).populate('customer', 'name email');
        
        if (updatedProject.status === 'failed') {
    
          results.projectsFailed++;
          
          await this.createNotice(
            `Project Failed - ${project.title}`,
            'The project failed because there were no eligible bids for Round 1 selection.',
            'customer',
            'error',
            updatedProject.customer._id
          );

          await EmailService.sendRound1FailedCustomer(
            updatedProject.customer.email,
            updatedProject.title
          );

        } else {
          results.round1Completed++;
      
          
          // Notify customer (notice)
          await this.createNotice(
            `Round 1 Completed - ${project.title}`,
            'Round 1 bidding has ended. Top 3 bids have been automatically selected for your review.',
            'customer',
            'info',
            updatedProject.customer._id
          );

          // Email to customer
          await EmailService.sendRound1CompletedCustomer(
            updatedProject.customer.email,
            updatedProject.title
          );

          // Notify top 3 sellers
          const top3Bids = await Bid.find({
            project: project._id,
            selectionStatus: 'selected-round1'
          }).populate('seller', 'name email');

          for (const bid of top3Bids) {
            await this.createNotice(
              `Selected for Customer Review - ${project.title}`,
              'Congratulations! Your bid has been selected in the top 3. Customer will now review your bid and may mark as defected with remarks.',
              'seller',
              'success',
              bid.seller._id
            );

            await EmailService.sendRound1SelectedSeller(
              bid.seller.email,
              project.title
            );
          }

          // Notify waiting queue sellers
          const waitingBids = await Bid.find({
            project: project._id,
            selectionStatus: 'waiting-queue'
          }).populate('seller', 'name email');

          for (const bid of waitingBids) {
            await this.createNotice(
              `Waiting Queue - ${project.title}`,
              `Your bid is in waiting queue position ${bid.queuePosition}. You may be promoted if any top 3 bids are defected and not resubmitted within 24 hours.`,
              'seller',
              'info',
              bid.seller._id
            );

            await EmailService.sendRound1WaitingSeller(
              bid.seller.email,
              project.title,
              bid.queuePosition
            );
          }

          // Notify lost sellers
          const lost = await Bid.find({
            project: project._id,
            selectionStatus: 'lost'
          }).populate('seller', 'name email');

          for (const bid of lost) {
            await this.createNotice(
              `Bid Not Selected - ${project.title}`,
              `Your bid is outside the top 10 for this project after Round 1.`,
              'seller',
              'info',
              bid.seller._id
            );

            await EmailService.sendRound1LostSeller(
              bid.seller.email,
              project.title
            );
          }
        }

      } catch (error) {
      
        results.validationErrors++;
        
        project.status = 'failed';
        project.biddingRounds.round1.status = 'completed';
        await project.save();
        results.projectsFailed++;
      }
    }
  } catch (error) {

  }
}

    // ==================== EXPIRED RESUBMISSIONS ====================
    async handleExpiredResubmissions(results, now) {
        try {
        
            
            // Handle expired defected bids across all projects
            await this.handleExpiredDefectedBids(results, now);
            
            // Handle projects with expired resubmissions
            await this.handleProjectExpiredResubmissions(results, now);

        } catch (error) {
           
        }
    }

  // 2) UPDATED: handleExpiredDefectedBids
// Make sure at top of this file you have:
// const EmailService = require('../services/EmailService');
async handleExpiredDefectedBids(results, now) {
  try {
   

    const expiredDefectedBids = await Bid.find({
      selectionStatus: 'defected',
      resubmissionDeadline: { $lte: now }
    });

  

    for (const bid of expiredDefectedBids) {
      try {
        // Mark bid as lost
        const result = await bid.autoMarkAsLostIfExpired();
        
        if (result.promoted && result.promotedBidId) {
          // SEND NOTICES HERE - CENTRALIZED LOCATION
          await this.sendPromotionAndLostNotices(
            bid.project,
            bid._id,
            result.promotedBidId
          );
        } else {
          // Still send lost notice even if no promotion
          await this.sendPromotionAndLostNotices(
            bid.project,
            bid._id,
            null
          );
        }

        results.defectedExpired++;

      } catch (error) {
   
        results.validationErrors++;
      }
    }
  } catch (error) {

  }
}
// 3) UPDATED: handleProjectExpiredResubmissions
// statusAutomation.handleProjectExpiredResubmissions
async handleProjectExpiredResubmissions(results, now) {
  try {
 

    // Find projects with defected bids
    const projects = await Project.find({
      'round1Selections.top3.status': 'defected'
    });



    for (const project of projects) {
      try {
        // Handle expired resubmissions (marks bids as lost)
        const expiredResults = await project.handleExpiredResubmissions();
        
        // Send notices for each expired bid
        for (const result of expiredResults) {
          await this.sendPromotionAndLostNotices(
            project._id,
            result.bidId,
            result.promotedBidId
          );
          
          if (result.promoted) {
            results.waitingPromoted = (results.waitingPromoted || 0) + 1;
          }
        }

      } catch (error) {
      
        results.validationErrors = (results.validationErrors || 0) + 1;
      }
    }
  } catch (err) {

    throw err;
  }
}


async processRound2Completion(results, now) {
  try {
    const round2Projects = await Project.find({
      'biddingRounds.currentRound': 2,
      'biddingRounds.round2.status': 'active',
      'biddingRounds.round2.endDate': { $lte: now },
      'biddingRounds.round2.winnerSelected': false
    })
    .populate('customer')
    .populate('biddingRounds.round2.selectedBids');


    for (const project of round2Projects) {
      try {
        
        // Use project method to complete Round 2 and select lowest bidder as winner
        // This will automatically initialize the contract
        await project.completeRound2();
        
        // Get updated project data
        const updatedProject = await Project.findById(project._id);
        
       
        results.round2Completed++;

        // Check if project was awarded
        if (updatedProject.status === 'awarded') {
         
          
          // Check if contract was created
          const contract = await Contract.findOne({
            project: updatedProject._id,
            bid: updatedProject.selectedBid
          });
          
          if (contract) {
          
          } else {
         
            // Try to initialize contract again
            try {
              const winningBid = await Bid.findById(updatedProject.selectedBid).populate('seller');
              if (winningBid) {
                await updatedProject.initializeContractForWinner(winningBid, updatedProject.finalWinner.winningAmount);
             
              }
            } catch (retryError) {
             
            }
          }
        } else {
       
        }

      } catch (error) {
    
        results.validationErrors++;
      }
    }
  } catch (error) {

  }
}
 


// Add this method to your StatusAutomation class
async sendPromotionAndLostNotices(projectId, defectedBidId, promotedBidId) {
  try {



    // Get project
    const project = await Project.findById(projectId);
    if (!project) {
     
      return;
    }

    // Get defected bid and seller
    const defectedBid = await Bid.findById(defectedBidId).populate('seller', 'name email');
    if (!defectedBid) {
    
      return;
    }

    // Find the promotion record
    const promotionIndex = project.round1Selections.promotions.findIndex(
      p => p.defectedBid && p.defectedBid.toString() === defectedBidId.toString()
    );

    if (promotionIndex === -1) {

      return;
    }

    const promotion = project.round1Selections.promotions[promotionIndex];

    // === 1. SEND LOST NOTICE TO DEFECTED SELLER ===
    if (defectedBid.seller && !promotion.lostNoticeSent) {
      try {
        // Create lost notice
        await Notice.create({
          title: `Bid Lost - ${project.title}`,
          content: `Your bid on project "${project.title}" has been marked as lost because you did not resubmit within the 3-minute deadline.`,
          targetAudience: ['seller'],
          specificUser: defectedBid.seller._id,
          specificEmail: defectedBid.seller.email,
          targetId: defectedBid.seller._id,
          type: 'error',
          priority: 'high',
          isActive: true,
          startDate: new Date(),
          endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          createdBy: project.customer || null
        });

        // Send lost email
        await EmailService.sendDefectedBidExpiredSeller(
          defectedBid.seller.email, 
          project.title
        );


        
        // Mark lost notice as sent
        project.round1Selections.promotions[promotionIndex].lostNoticeSent = true;
      } catch (err) {
      
      }
    }

    // === 2. SEND PROMOTION NOTICE TO PROMOTED SELLER ===
    if (promotedBidId && !promotion.noticeSent) {
      try {
        const promotedBid = await Bid.findById(promotedBidId).populate('seller', 'name email');
        
        if (promotedBid && promotedBid.seller) {
          // Create promotion notice
          await Notice.create({
            title: `Promoted to Top 3 - ${project.title}`,
            content: `Congratulations! You have been promoted to Top 3 for project "${project.title}" because a previously defected bid expired.`,
            targetAudience: ['seller'],
            specificUser: promotedBid.seller._id,
            specificEmail: promotedBid.seller.email,
            targetId: promotedBid.seller._id,
            type: 'success',
            priority: 'high',
            isActive: true,
            startDate: new Date(),
            endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
            createdBy: project.customer || null
          });

          // Send promotion email
          await EmailService.sendWaitingBidPromotedSeller(
            promotedBid.seller.email,
            project.title
          );

          
          // Mark promotion notice as sent
          project.round1Selections.promotions[promotionIndex].noticeSent = true;
        }
      } catch (err) {
     
      }
    }

    // Save project
    await project.save();


  } catch (error) {
   
  }
}

// ✅ NOTIFY ALL LOSING FINAL ROUND SELLERS
async notifyLosingFinalRoundSellers(project, winningBid) {
  try {
    

    const query = {
      project: project._id,
      _id: { $ne: winningBid._id }
    };

    // Only notify final round sellers
    if (winningBid.round2Bid) {
      query.round2Bid = { $exists: true };
    }

    const losingBids = await Bid.find(query).populate("seller");

    if (!losingBids.length) {
    
      return;
    }

    for (const bid of losingBids) {
      if (!bid.seller) continue;

      // ✅ IN-APP NOTICE
      await this.createNotice(
        `Final Round Result - ${project.title}`,
        `Result for final round declared.Thanks for participatipating and sorry for not choosen for ${project.title}.keep trying on next project`,
        "seller",
        "info",
        bid.seller._id
      );

      // ✅ EMAIL
      if (bid.seller.email) {
        await EmailService.sendBidLostFinalRoundSeller(
          bid.seller.email,
          project.title
        );
      }
    }

  } catch (err) {

  }
}

async handleContractCorrection(contract, results, now) {
  try {
    if (contract.isRejectionExpired && contract.isRejectionExpired()) {
     
      await this.cancelExpiredContract(contract, results);
    } else {
 
    }
  } catch (error) {
   
    results.validationErrors++;
  }
}



   async handleExpiredCorrections(results, now) {
  try {
    const expiredContracts = await Contract.find({
      status: 'correcting',
      'currentRejection.deadline': { $lte: now }
    }).populate('project').populate('customer').populate('seller');

 

    for (const contract of expiredContracts) {
      try {
        await this.cancelExpiredContract(contract, results);
      } catch (error) {
      
        results.validationErrors++;
      }
    }
  } catch (error) {

  }
}

async cancelExpiredContract(contract, results) {
  try {
    
    
    contract.status = 'cancelled';
    // Use undefined instead of null to avoid validation errors
    contract.currentRejection = undefined;
    await contract.save();

    const projectTitle = contract.project?.title || 'Project';

    // Mark bid as cancelled
    if (contract.bid && contract.bid._id) {
      await Bid.findByIdAndUpdate(contract.bid._id, {
        status: 'cancelled',
        selectionStatus: 'lost'
      });
    }

    // Reset project status
    if (contract.project && contract.project._id) {
      await Project.findByIdAndUpdate(contract.project._id, {
        selectedBid: null,
        status: 'failed'
      });
    }

    // Notify parties via in-app notices + email
    if (contract.customer) {
      const customerId = contract.customer._id || contract.customer;

      await this.createNotice(
        `Contract Cancelled - ${projectTitle}`,
        'Contract cancelled due to missed correction deadline.',
        'customer',
        'warning',
        customerId
      );

      // send email if we have full customer doc with email
      if (contract.customer.email) {
        await EmailService.sendContractCancelledCustomer(
          contract.customer.email,
          projectTitle
        );
      }
    }

    if (contract.seller) {
      const sellerId = contract.seller._id || contract.seller;

      await this.createNotice(
        `Contract Cancelled - ${projectTitle}`,
        'Contract cancelled due to missed correction deadline.',
        'seller',
        'warning',
        sellerId
      );

      // send email if we have full seller doc with email
      if (contract.seller.email) {
        await EmailService.sendContractCancelledSeller(
          contract.seller.email,
          projectTitle
        );
      }
    }

    
    results.contractsCancelled++;

  } catch (error) {
   
    results.validationErrors++;
  }
}

// ==================== CONTRACT MANAGEMENT ====================
async manageContracts(results, now) {
  try {
    const contracts = await Contract.find({
      status: { $in: ['pending-customer', 'pending-seller', 'pending-admin', 'correcting'] }
    })
    .populate('project')
    .populate('seller') 
    .populate('customer')
    .populate('bid');


    for (const contract of contracts) {
      try {
        switch (contract.status) {
          case 'pending-customer':
            if (contract.customerSignedContract && contract.customerSignedContract.url) {
              await contract.completeCustomerStep();
              
            }
            break;

          case 'pending-seller':
            if (contract.sellerSignedContract && contract.sellerSignedContract.url) {
              await contract.completeSellerStep();
           
            }
            break;

          case 'correcting':
            await this.handleContractCorrection(contract, results, now);
            break;

          case 'pending-admin':
            // Wait for manual admin approval
          
            break;
        }
      } catch (error) {
      
        results.validationErrors++;
      }
    }

    // Handle expired corrections
    await this.handleExpiredCorrections(results, now);

  } catch (error) {

  }
}
async initializeContractForWinner(project, winningBid, results) {
  try {
  

    // ✅ CHECK IF CONTRACT ALREADY EXISTS
    const existingContract = await Contract.findOne({
      project: project._id,
      bid: winningBid._id
    });

    if (existingContract) {
    

      // ✅ STILL NOTIFY LOSING FINAL ROUND SELLERS
      await this.notifyLosingFinalRoundSellers(project, winningBid);

      return existingContract;
    }

    // ✅ GET CUSTOMER & SELLER
    const customer = await User.findById(project.customer);
    const seller = await User.findById(winningBid.seller);

    if (!customer) throw new Error('Customer not found');
    if (!seller) throw new Error('Seller not found');

    try {
      // ✅ GENERATE PDFs
      const customerTemplate = await PDFGenerator.generateContract(
        'customer', winningBid, project, customer, seller
      );

      const sellerTemplate = await PDFGenerator.generateContract(
        'seller', winningBid, project, customer, seller
      );

      // ✅ CREATE CONTRACT
      const contract = new Contract({
        bid: winningBid._id,
        project: project._id,
        customer: project.customer,
        seller: winningBid.seller._id,
        contractValue: winningBid.round2Bid?.amount || winningBid.amount,
        status: 'pending-customer',
        currentStep: 1,
        autoGenerated: true,

        customerTemplate: {
          public_id: customerTemplate.public_id,
          url: customerTemplate.secure_url,
          filename: `customer_contract_${winningBid._id}.pdf`,
          bytes: customerTemplate.bytes,
          generatedAt: new Date()
        },
        sellerTemplate: {
          public_id: sellerTemplate.public_id,
          url: sellerTemplate.secure_url,
          filename: `seller_contract_${winningBid._id}.pdf`,
          bytes: sellerTemplate.bytes,
          generatedAt: new Date()
        },

        terms: new Map([
          ['projectTitle', project.title],
          ['projectDescription', project.description],
          ['contractValue', (winningBid.round2Bid?.amount || winningBid.amount).toString()],
          ['startDate', project.timeline.startDate.toISOString()],
          ['endDate', project.timeline.endDate.toISOString()],
          ['category', project.category],
          ['customerName', customer.name],
          ['sellerName', seller.companyName || seller.name],
          ['customerEmail', customer.email],
          ['sellerEmail', seller.email]
        ]),

        createdAt: new Date(),
        updatedAt: new Date()
      });

      await contract.save();
      if (results) results.contractsCreated++;

      // ✅ WINNER NOTICES
      await this.createNotice(
        `Contract Ready - ${project.title}`,
        `Your bid won! Wait for customer to upload signed contract first.`,
        'seller',
        'success',
        winningBid.seller._id
      );

      await this.createNotice(
        `Contract Ready - ${project.title}`,
        `Winner selected! Download contract template, sign and upload to proceed.`,
        'customer',
        'info',
        project.customer._id
      );

      await this.createNotice(
        `New Contract - ${project.title}`,
        `New contract created and waiting for customer upload.`,
        'admin',
        'info'
      );

      // ✅ WINNER EMAILS
      if (customer.email) {
        await EmailService.sendContractInitializedCustomer(customer.email, project.title);
      }

      if (seller.email) {
        await EmailService.sendContractInitializedSeller(seller.email, project.title);
      }

     

      // ✅ ✅ FINAL ROUND LOSING SELLERS NOTIFICATION
      await this.notifyLosingFinalRoundSellers(project, winningBid);

      return contract;

    } catch (pdfError) {
     

      // ✅ CREATE CONTRACT WITHOUT PDF
      const contract = new Contract({
        bid: winningBid._id,
        project: project._id,
        customer: project.customer,
        seller: winningBid.seller._id,
        contractValue: winningBid.round2Bid?.amount || winningBid.amount,
        status: 'pending-customer',
        currentStep: 1,
        autoGenerated: true,
        createdAt: new Date(),
        updatedAt: new Date()
      });

      await contract.save();
      if (results) results.contractsCreated++;

      // ✅ STILL NOTIFY WINNER
      await this.createNotice(
        `Contract Ready - ${project.title}`,
        `Your bid won! Contract created but template failed. Contact support if needed.`,
        'seller',
        'warning',
        winningBid.seller._id
      );

      await this.createNotice(
        `Contract Ready - ${project.title}`,
        `Winner selected but contract template failed. Please try again.`,
        'customer',
        'warning',
        project.customer._id
      );

      if (customer.email) {
        await EmailService.sendContractInitializedCustomer(customer.email, project.title);
      }

      if (seller.email) {
        await EmailService.sendContractInitializedSeller(seller.email, project.title);
      }

      // ✅ ✅ STILL NOTIFY LOSING SELLERS
      await this.notifyLosingFinalRoundSellers(project, winningBid);

      return contract;
    }

  } catch (error) {

    return null;
  }
}



    // ==================== CLEANUP EXPIRED PROJECTS ====================
    async cleanupExpiredProjects(results, now) {
        try {
            const thirtyDaysAgo = new Date(now.getTime() - (30 * 24 * 60 * 60 * 1000));
            
            const expiredProjects = await Project.find({
                status: { $in: ['completed', 'failed', 'cancelled'] },
                updatedAt: { $lte: thirtyDaysAgo },
                isArchived: { $ne: true }
            });

            for (const project of expiredProjects) {
                try {
                    project.isArchived = true;
                    project.archivedAt = now;
                    await project.save();
                    
                    results.expiredProjects++;
                  
                } catch (error) {
                
                    results.validationErrors++;
                }
            }
        } catch (error) {
          
        }
    }
     
    // ==================== NOTIFICATION SYSTEM ====================
    async createNotice(title, content, audience, type, specificUser = null) {
        try {
            const notice = new Notice({
                title,
                content,
                targetAudience: audience,
                specificUser: specificUser,
                noticeType: type,
                isActive: true,
                startDate: new Date(),
                endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
                createdAt: new Date(),
                updatedAt: new Date()
            });
            await notice.save();
           
        } catch (error) {
           
        }
    }

    // ==================== DEBUGGING METHOD ====================
    async debugRoundIssues() {
    
        
        const projects = await Project.find({
            'biddingRounds.currentRound': { $in: [1, 1.5, 2] }
        }).select('title status biddingRounds round1Selections');
        
        projects.forEach(project => {
        
        });
    }

    // ==================== MANUAL TRIGGER FOR TESTING ====================
    async manualUpdate(projectId = null) {
        try {
    
            
            // Debug current state
            await this.debugRoundIssues();
            
            if (projectId) {
                
                const project = await Project.findById(projectId);
                if (project) {
                    // Force bid end date to past for immediate testing
                    await Project.findByIdAndUpdate(
                        projectId,
                        {
                            'bidSettings.bidEndDate': new Date(Date.now() - 24 * 60 * 60 * 1000),
                            'biddingRounds.round1.endDate': new Date(Date.now() - 24 * 60 * 60 * 1000)
                        },
                        { runValidators: false }
                    );
                  
                }
            }
            
            const result = await this.updateAllProjectStatuses();
            return {
                success: true,
                message: 'Manual automation completed',
                data: result
            };
        } catch (error) {
          
            return {
                success: false,
                message: 'Automation failed',
                error: error.message
            };
        }
    }

    // ==================== START AUTOMATION SERVICE ====================
    start() {
        if (this.isRunning) {
            
            return;
        }
        
        // Run every 2 minutes for testing
        cron.schedule('*/2 * * * *', async () => {
            try {
                if (this.isRunning) {
                    await this.updateAllProjectStatuses();
                }
            } catch (error) {
            
            }
        });

        this.isRunning = true;
    }

    stop() {
        this.isRunning = false;
       
    }
}

module.exports = new StatusAutomationService();