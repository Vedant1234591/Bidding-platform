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
    // constructor() {
    //     this.isRunning = false;
    // }



  constructor() {
    this.cronTask = null;   // holds cron instance
    this.isExecuting = false;
  }

  // 🔍 CHECK IF ANY ACTIVE PROJECT EXISTS
async hasActiveProjects() {
  const mongoose = require('mongoose');

  // 🚨 MongoDB not connected yet → do nothing
  if (mongoose.connection.readyState !== 1) {
    return false;
  }

  const count = await Project.countDocuments({
    status: { $nin: ['completed', 'failed', 'cancelled'] }
  });

  return count > 0;
}


  // ▶ START ONLY WHEN PROJECT EXISTS
  async start() {
    // Prevent duplicate cron
    if (this.cronTask) return;

    const hasProjects = await this.hasActiveProjects();
    if (!hasProjects) {
      console.log('⏸ Status automation not started (no active projects)');
      return;
    }

    this.cronTask = cron.schedule('*/3 * * * *', async () => {
      // Prevent overlapping execution
      if (this.isExecuting) return;

      try {
        // 🔴 AUTO-STOP if no active projects left
        const stillActive = await this.hasActiveProjects();
        if (!stillActive) {
          await this.stop();
          return;
        }

        this.isExecuting = true;
        await this.updateAllProjectStatuses();

      } catch (err) {
        console.error('Status automation error:', err);
      } finally {
        this.isExecuting = false;
      }
    });

    console.log('▶ Status automation started');
  }

  // 🛑 STOP AUTOMATION COMPLETELY
  async stop() {
    if (this.cronTask) {
      this.cronTask.stop();
      this.cronTask = null;
      console.log('🛑 Status automation stopped (no active projects)');
    }
  }












  //  start() {
  //       if (this.isRunning) {
            
  //           return;
  //       }
        
  //       // Run every 2 minutes for testing
  //       cron.schedule('*/2 * * * *', async () => {
  //           try {
  //               if (this.isRunning) {
  //                   await this.updateAllProjectStatuses();
  //               }
  //           } catch (error) {
            
  //           }
  //       });

  //       this.isRunning = true;
  //   }

  //   stop() {
  //       this.isRunning = false;
       
  //   }






    // ==================== CORE AUTOMATION METHOD ====================
    async updateAllProjectStatuses() {
        try {
            console.log('🔄 === COMPLETE PROJECT LIFECYCLE AUTOMATION STARTED ===');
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

            console.log('\n📊 === COMPLETE AUTOMATION SUMMARY ===');
            Object.entries(results).forEach(([key, value]) => {
                if (value > 0) {
                    console.log(`📈 ${key}: ${value}`);
                }
            });
            
            console.log('✅ === AUTOMATION CYCLE COMPLETED ===\n');
            return results;

        } catch (error) {
            console.error('❌ Complete automation error:', error);
            throw error;
        }
    }


    // ==================== BIDDING ROUNDS MANAGEMENT ====================
    async manageBiddingRounds(results, now) {
        try {
            console.log('🔄 Managing bidding rounds...');
            
            // 🎯 PHASE 1: Process Round 1 Completion
            await this.processRound1Completion(results, now);
            
        
            
            // 🎯 PHASE 3: Process Round 2 Completion & Winner Selection
            await this.processRound2Completion(results, now);

        } catch (error) {
            console.error('❌ Bidding rounds management error:', error);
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

    console.log(`🎯 Processing ${round1Projects.length} Round 1 projects for completion`);

    for (const project of round1Projects) {
      try {
        console.log(`🔄 Completing Round 1 for: ${project.title}`);
        
        const bidCount = await Bid.countDocuments({ 
          project: project._id,
          $or: [
            { round: 1 },
            { round: { $exists: false } }
          ]
        });
        
        console.log(`📊 Found ${bidCount} total bids for project ${project.title}`);
        
        if (bidCount === 0) {
          console.log(`❌ No bids found for project: ${project.title}, marking as failed`);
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
          console.log(`❌ Project failed after Round 1 completion: ${project.title}`);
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
          console.log(`✅ Round 1 completed: ${project.title}`);
          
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
        console.error(`❌ Error completing Round 1 for ${project.title}:`, error.message);
        results.validationErrors++;
        
        project.status = 'failed';
        project.biddingRounds.round1.status = 'completed';
        await project.save();
        results.projectsFailed++;
      }
    }
  } catch (error) {
    console.error('❌ Round 1 completion error:', error);
  }
}

    // ==================== EXPIRED RESUBMISSIONS ====================
    async handleExpiredResubmissions(results, now) {
        try {
            console.log('⏰ Handling expired resubmissions...');
            
            // Handle expired defected bids across all projects
            await this.handleExpiredDefectedBids(results, now);
            
            // Handle projects with expired resubmissions
            await this.handleProjectExpiredResubmissions(results, now);

        } catch (error) {
            console.error('❌ Expired resubmissions error:', error);
        }
    }

  // 2) UPDATED: handleExpiredDefectedBids
// Make sure at top of this file you have:
// const EmailService = require('../services/EmailService');
async handleExpiredDefectedBids(results, now) {
  try {
    console.log(`⏰ Checking expired defected bids`);

    const expiredDefectedBids = await Bid.find({
      selectionStatus: 'defected',
      resubmissionDeadline: { $lte: now }
    });

    console.log(`⏰ Found ${expiredDefectedBids.length} expired defected bids`);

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
        console.error(`❌ Error handling expired defected bid ${bid._id}:`, error);
        results.validationErrors++;
      }
    }
  } catch (error) {
    console.error('❌ Expired defected bids error:', error);
  }
}
// 3) UPDATED: handleProjectExpiredResubmissions
// statusAutomation.handleProjectExpiredResubmissions
async handleProjectExpiredResubmissions(results, now) {
  try {
    console.log(`🔔 Checking projects with expired resubmissions`);

    // Find projects with defected bids
    const projects = await Project.find({
      'round1Selections.top3.status': 'defected'
    });

    console.log(`🔔 Found ${projects.length} projects with defected bids`);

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
        console.error(`❌ Error processing project ${project._id}:`, error);
        results.validationErrors = (results.validationErrors || 0) + 1;
      }
    }
  } catch (err) {
    console.error('❌ handleProjectExpiredResubmissions error:', err);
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

    console.log(`🏆 Processing ${round2Projects.length} Round 2 projects for winner selection`);

    for (const project of round2Projects) {
      try {
        console.log(`🔄 Auto-completing Round 2 for: ${project.title}`);
        console.log(`⏰ Round 2 end date: ${project.biddingRounds.round2.endDate}, Now: ${now}`);
        
        // Use project method to complete Round 2 and select lowest bidder as winner
        // This will automatically initialize the contract
        await project.completeRound2();
        
        // Get updated project data
        const updatedProject = await Project.findById(project._id);
        
        console.log(`✅ Round 2 completed: ${project.title}, Status: ${updatedProject.status}`);
        results.round2Completed++;

        // Check if project was awarded
        if (updatedProject.status === 'awarded') {
          console.log(`🎉 Project awarded: ${updatedProject.title}`);
          
          // Check if contract was created
          const contract = await Contract.findOne({
            project: updatedProject._id,
            bid: updatedProject.selectedBid
          });
          
          if (contract) {
            console.log(`✅ Contract found: ${contract._id} with status: ${contract.status}`);
          } else {
            console.log(`❌ No contract found for awarded project ${updatedProject._id}`);
            // Try to initialize contract again
            try {
              const winningBid = await Bid.findById(updatedProject.selectedBid).populate('seller');
              if (winningBid) {
                await updatedProject.initializeContractForWinner(winningBid, updatedProject.finalWinner.winningAmount);
                console.log(`✅ Contract initialized on second attempt for project ${updatedProject._id}`);
              }
            } catch (retryError) {
              console.error(`❌ Second contract initialization attempt failed: ${retryError.message}`);
            }
          }
        } else {
          console.log(`❌ Project not awarded after Round 2: ${updatedProject.title}, Status: ${updatedProject.status}`);
        }

      } catch (error) {
        console.error(`❌ Error auto-completing Round 2 for ${project.title}:`, error.message);
        console.error(error.stack);
        results.validationErrors++;
      }
    }
  } catch (error) {
    console.error('❌ Round 2 completion error:', error);
    console.error(error.stack);
  }
}
 


// Add this method to your StatusAutomation class
async sendPromotionAndLostNotices(projectId, defectedBidId, promotedBidId) {
  try {


    console.log(`🔔 SENDING NOTICES for project ${projectId}, defected: ${defectedBidId}, promoted: ${promotedBidId}`);

    // Get project
    const project = await Project.findById(projectId);
    if (!project) {
      console.error('❌ Project not found:', projectId);
      return;
    }

    // Get defected bid and seller
    const defectedBid = await Bid.findById(defectedBidId).populate('seller', 'name email');
    if (!defectedBid) {
      console.error('❌ Defected bid not found:', defectedBidId);
      return;
    }

    // Find the promotion record
    const promotionIndex = project.round1Selections.promotions.findIndex(
      p => p.defectedBid && p.defectedBid.toString() === defectedBidId.toString()
    );

    if (promotionIndex === -1) {
      console.error('❌ No promotion record found for defected bid:', defectedBidId);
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

        console.log(`✅ Lost notice/email sent to ${defectedBid.seller.email}`);
        
        // Mark lost notice as sent
        project.round1Selections.promotions[promotionIndex].lostNoticeSent = true;
      } catch (err) {
        console.error('❌ Error sending lost notice:', err);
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

          console.log(`✅ Promotion notice/email sent to ${promotedBid.seller.email}`);
          
          // Mark promotion notice as sent
          project.round1Selections.promotions[promotionIndex].noticeSent = true;
        }
      } catch (err) {
        console.error('❌ Error sending promotion notice:', err);
      }
    }

    // Save project
    await project.save();
    console.log(`✅ All notices sent for project ${projectId}`);

  } catch (error) {
    console.error('❌ Error in sendPromotionAndLostNotices:', error);
  }
}

// ✅ NOTIFY ALL LOSING FINAL ROUND SELLERS
async notifyLosingFinalRoundSellers(project, winningBid) {
  try {
    console.log("🔔 Notifying all losing final round sellers...");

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
      console.log("ℹ️ No losing final-round sellers found.");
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

    console.log("✅ All losing sellers notified successfully.");
  } catch (err) {
    console.error("❌ Error notifying losing sellers:", err);
  }
}



















async handleContractCorrection(contract, results, now) {
  try {
    if (contract.isRejectionExpired && contract.isRejectionExpired()) {
      console.log(`⏰ Contract correction expired: ${contract._id}`);
      await this.cancelExpiredContract(contract, results);
    } else {
      console.log(`⏳ Contract still in correction period: ${contract._id}`);
    }
  } catch (error) {
    console.error(`❌ Contract correction error for ${contract._id}:`, error.message);
    results.validationErrors++;
  }
}



   async handleExpiredCorrections(results, now) {
  try {
    const expiredContracts = await Contract.find({
      status: 'correcting',
      'currentRejection.deadline': { $lte: now }
    }).populate('project').populate('customer').populate('seller');

    console.log(`⏰ Found ${expiredContracts.length} contracts with expired corrections`);

    for (const contract of expiredContracts) {
      try {
        await this.cancelExpiredContract(contract, results);
      } catch (error) {
        console.error(`❌ Error handling expired correction for contract ${contract._id}:`, error.message);
        results.validationErrors++;
      }
    }
  } catch (error) {
    console.error('❌ Expired corrections error:', error);
  }
}

async cancelExpiredContract(contract, results) {
  try {
    console.log(`❌ Cancelling expired contract: ${contract._id}`);
    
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

    console.log(`✅ Contract cancelled: ${contract._id}`);
    results.contractsCancelled++;

  } catch (error) {
    console.error(`❌ Error cancelling contract ${contract._id}:`, error.message);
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

    console.log(`📄 Managing ${contracts.length} contracts`);

    for (const contract of contracts) {
      try {
        switch (contract.status) {
          case 'pending-customer':
            if (contract.customerSignedContract && contract.customerSignedContract.url) {
              await contract.completeCustomerStep();
              console.log(`✅ Contract moved to pending-seller: ${contract.project?.title || 'Unknown Project'}`);
            }
            break;

          case 'pending-seller':
            if (contract.sellerSignedContract && contract.sellerSignedContract.url) {
              await contract.completeSellerStep();
              console.log(`✅ Contract moved to pending-admin: ${contract.project?.title || 'Unknown Project'}`);
            }
            break;

          case 'correcting':
            await this.handleContractCorrection(contract, results, now);
            break;

          case 'pending-admin':
            // Wait for manual admin approval
            console.log(`⏳ Contract waiting admin approval: ${contract.project?.title || 'Unknown Project'}`);
            break;
        }
      } catch (error) {
        console.error(`❌ Error managing contract ${contract._id}:`, error.message);
        results.validationErrors++;
      }
    }

    // Handle expired corrections
    await this.handleExpiredCorrections(results, now);

  } catch (error) {
    console.error('❌ Contract management error:', error);
  }
}
async initializeContractForWinner(project, winningBid, results) {
  try {
    console.log('📝 Initializing contract for winning bid...', {
      projectId: project._id,
      bidId: winningBid._id,
      projectTitle: project.title
    });

    // ✅ CHECK IF CONTRACT ALREADY EXISTS
    const existingContract = await Contract.findOne({
      project: project._id,
      bid: winningBid._id
    });

    if (existingContract) {
      console.log('⏭️ Contract already exists:', existingContract._id);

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

      console.log(`📢 Winner notified successfully for contract ${contract._id}`);

      // ✅ ✅ FINAL ROUND LOSING SELLERS NOTIFICATION
      await this.notifyLosingFinalRoundSellers(project, winningBid);

      return contract;

    } catch (pdfError) {
      console.error('❌ PDF generation failed:', pdfError);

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
    console.error('❌ Contract initialization failed:', error);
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
                    console.log(`🗑️ Archived expired project: ${project.title}`);
                } catch (error) {
                    console.error(`❌ Error archiving ${project.title}:`, error.message);
                    results.validationErrors++;
                }
            }
        } catch (error) {
            console.error('❌ Cleanup error:', error);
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
            console.log(`📢 Notice created: ${title} for ${audience}`);
        } catch (error) {
            console.error('❌ Notice creation error:', error);
        }
    }

    // ==================== DEBUGGING METHOD ====================
    async debugRoundIssues() {
        console.log('🔍 DEBUGGING ROUND ISSUES');
        
        const projects = await Project.find({
            'biddingRounds.currentRound': { $in: [1, 1.5, 2] }
        }).select('title status biddingRounds round1Selections');
        
        projects.forEach(project => {
            console.log(`📋 Project: ${project.title}`);
            console.log(`   Status: ${project.status}`);
            console.log(`   Current Round: ${project.biddingRounds.currentRound}`);
            console.log(`   Round1 Status: ${project.biddingRounds.round1.status}`);
            console.log(`   Round2 Status: ${project.biddingRounds.round2.status}`);
            console.log(`   Top 3 Count: ${project.round1Selections?.top3?.length || 0}`);
            console.log(`   Waiting Queue: ${project.round1Selections?.waitingQueue?.length || 0}`);
            console.log('---');
        });
    }

    // ==================== MANUAL TRIGGER FOR TESTING ====================
    async manualUpdate(projectId = null) {
        try {
            console.log('🔄 === MANUAL AUTOMATION TRIGGERED ===');
            
            // Debug current state
            await this.debugRoundIssues();
            
            if (projectId) {
                console.log(`🔧 Processing specific project: ${projectId}`);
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
                    console.log(`🔧 Set bid end date to past for: ${project.title}`);
                }
            }
            
            const result = await this.updateAllProjectStatuses();
            return {
                success: true,
                message: 'Manual automation completed',
                data: result
            };
        } catch (error) {
            console.error('❌ Manual automation error:', error);
            return {
                success: false,
                message: 'Automation failed',
                error: error.message
            };
        }
    }

 
}

module.exports = new StatusAutomationService();