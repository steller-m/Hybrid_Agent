const { expect } = require("chai");
const { ethers } = require("hardhat");

const USDC = (n) => ethers.parseUnits(n.toString(), 6);
const LISTING_REF = ethers.id("listing:demo:1");

describe("HybridEscrow", function () {
  let usdc, mandates, escrow;
  let admin, owner, agent, buyer, feeRecipient, arbiter;
  const platformFeeBps = 100; // 1%

  beforeEach(async function () {
    [admin, owner, agent, buyer, feeRecipient, arbiter] = await ethers.getSigners();

    const MockUSDC = await ethers.getContractFactory("MockUSDC");
    usdc = await MockUSDC.deploy();

    const MandateRegistry = await ethers.getContractFactory("MandateRegistry");
    mandates = await MandateRegistry.deploy();

    const HybridEscrow = await ethers.getContractFactory("HybridEscrow");
    escrow = await HybridEscrow.deploy(
      await usdc.getAddress(),
      await mandates.getAddress(),
      feeRecipient.address,
      platformFeeBps,
      arbiter.address
    );

    await usdc.mint(buyer.address, USDC(1_000_000));
    await usdc.connect(buyer).approve(await escrow.getAddress(), USDC(1_000_000));
  });

  it("splits an agent-brokered sale: agent commission, platform fee, owner remainder", async function () {
    const price = USDC(100_000);
    const commissionBps = 500; // 5%

    await escrow
      .connect(agent)
      .createDeal(buyer.address, owner.address, agent.address, price, LISTING_REF, commissionBps);
    const dealId = (await escrow.nextDealId()) - 1n;

    await escrow.connect(buyer).fundDeal(dealId);
    expect(await usdc.balanceOf(await escrow.getAddress())).to.equal(price);

    await escrow.connect(buyer).confirmCompletion(dealId);

    expect(await usdc.balanceOf(agent.address)).to.equal(USDC(5_000)); // 5%
    expect(await usdc.balanceOf(owner.address)).to.equal(USDC(94_000)); // remainder
    // Platform fee is retained in the contract, not pushed to feeRecipient.
    expect(await usdc.balanceOf(feeRecipient.address)).to.equal(0);
    expect(await escrow.accruedFees()).to.equal(USDC(1_000)); // 1%
    expect(await usdc.balanceOf(await escrow.getAddress())).to.equal(USDC(1_000));

    // Only the deployer (owner) can withdraw fees.
    await expect(escrow.connect(agent).withdrawFees()).to.be.revertedWithCustomError(
      escrow,
      "OwnableUnauthorizedAccount"
    );
    await escrow.connect(admin).withdrawFees();
    expect(await usdc.balanceOf(feeRecipient.address)).to.equal(USDC(1_000));
    expect(await escrow.accruedFees()).to.equal(0);
    expect(await usdc.balanceOf(await escrow.getAddress())).to.equal(0);
  });

  it("pays no commission on an owner-direct sale", async function () {
    const price = USDC(50_000);

    await escrow
      .connect(owner)
      .createDeal(buyer.address, owner.address, ethers.ZeroAddress, price, LISTING_REF, 0);
    const dealId = (await escrow.nextDealId()) - 1n;

    await escrow.connect(buyer).fundDeal(dealId);
    await escrow.connect(buyer).confirmCompletion(dealId);

    expect(await usdc.balanceOf(owner.address)).to.equal(USDC(49_500));
    expect(await usdc.balanceOf(agent.address)).to.equal(0);
    expect(await escrow.accruedFees()).to.equal(USDC(500)); // 1% retained for deployer
  });

  it("rejects a deal whose commission and platform fee exceed 100%", async function () {
    await expect(
      escrow
        .connect(agent)
        .createDeal(buyer.address, owner.address, agent.address, USDC(10_000), LISTING_REF, 9_950)
    ).to.be.revertedWith("splits exceed 100%");
  });

  it("rejects deal creation from a caller who is neither seller nor agent", async function () {
    await expect(
      escrow
        .connect(buyer)
        .createDeal(buyer.address, owner.address, agent.address, USDC(10_000), LISTING_REF, 500)
    ).to.be.revertedWith("not seller side");
  });

  it("lets the arbiter refund the buyer on a dispute", async function () {
    const price = USDC(20_000);
    await escrow
      .connect(owner)
      .createDeal(buyer.address, owner.address, ethers.ZeroAddress, price, LISTING_REF, 0);
    const dealId = (await escrow.nextDealId()) - 1n;

    await escrow.connect(buyer).fundDeal(dealId);
    await escrow.connect(buyer).raiseDispute(dealId);
    await escrow.connect(arbiter).resolveDispute(dealId, false);

    expect(await usdc.balanceOf(buyer.address)).to.equal(USDC(1_000_000));
  });

  it("lets the seller claim after the dispute window elapses", async function () {
    const price = USDC(30_000);
    await escrow
      .connect(owner)
      .createDeal(buyer.address, owner.address, ethers.ZeroAddress, price, LISTING_REF, 0);
    const dealId = (await escrow.nextDealId()) - 1n;

    await escrow.connect(buyer).fundDeal(dealId);
    await ethers.provider.send("evm_increaseTime", [7 * 86400 + 1]);
    await ethers.provider.send("evm_mine", []);

    await escrow.connect(owner).claimAfterTimeout(dealId);
    expect(await usdc.balanceOf(owner.address)).to.equal(USDC(29_700)); // minus 1% fee
  });
});

describe("MandateRegistry", function () {
  let mandates;
  let owner, agent, other;
  const commissionBps = 500;
  let expiry;

  beforeEach(async function () {
    [owner, agent, other] = await ethers.getSigners();
    const MandateRegistry = await ethers.getContractFactory("MandateRegistry");
    mandates = await MandateRegistry.deploy();
    expiry = (await ethers.provider.getBlock("latest")).timestamp + 86400;
  });

  it("validates an accepted mandate for the agreed commission", async function () {
    await mandates.connect(owner).createMandate(agent.address, LISTING_REF, commissionBps, expiry);
    await mandates.connect(agent).acceptMandate(1);

    const [ok, bps] = await mandates.validate(1, owner.address, agent.address, LISTING_REF);
    expect(ok).to.equal(true);
    expect(bps).to.equal(commissionBps);
  });

  it("does not validate a pending mandate or the wrong party", async function () {
    await mandates.connect(owner).createMandate(agent.address, LISTING_REF, commissionBps, expiry);

    let [ok] = await mandates.validate(1, owner.address, agent.address, LISTING_REF);
    expect(ok).to.equal(false);

    await mandates.connect(agent).acceptMandate(1);
    [ok] = await mandates.validate(1, other.address, agent.address, LISTING_REF);
    expect(ok).to.equal(false);
    [ok] = await mandates.validate(1, owner.address, other.address, LISTING_REF);
    expect(ok).to.equal(false);
  });

  it("invalidates a mandate once revoked by the owner", async function () {
    await mandates.connect(owner).createMandate(agent.address, LISTING_REF, commissionBps, expiry);
    await mandates.connect(agent).acceptMandate(1);
    await mandates.connect(owner).revokeMandate(1);

    const [ok] = await mandates.validate(1, owner.address, agent.address, LISTING_REF);
    expect(ok).to.equal(false);
  });

  it("caps commission at 3000 bps", async function () {
    await expect(
      mandates.connect(owner).createMandate(agent.address, LISTING_REF, 3001, expiry)
    ).to.be.revertedWith("bad commission");
  });
});
