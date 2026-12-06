# Jessy Apparel

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Confirmed by the user on 2026-11-24: React.js frontend and Node.js/Express backend. The existing implementation uses React with TypeScript and Vite. SQLite through Node's built-in SQLite driver keeps this localhost version independent of cloud services. Node 24.13+ required. PostgreSQL is a future option for a multi-site deployment, not a dependency of this build.

## Users

Confirmed: a tailor shop. Updated 2026-12-02: the user wants a simple inventory system with exactly one administrator and no other users. That administrator manages materials, records stock in/out, and checks remaining quantities. No role selection or account management.

## Product Purpose

Turn the shop's Excel inventory into a working local inventory application with dummy records and one admin account. The workbook is the intended source of truth for the final fields.

## Operating Context

Confirmed business: tailoring. Inferred starting data: fabrics measured in meters, threads by cone, notions by piece or pack, tools and packaging. Allow fractional quantities for measured materials. Reference numbers can identify a tailoring job or purchase.

## Capabilities and Constraints

Run the application on localhost; do not deploy the website. The user authorized publishing the source to a public GitHub repository on 2026-11-25, superseding the earlier no-push constraint. Exclude local databases, credentials, dependencies, downloaded references, and temporary artifacts from Git. Follow GitHub Spec Kit. Persist real changes in a local database. Use clearly labeled synthetic data. The Excel file was mentioned but has not been provided or found in the workspace; exact sheet/column mapping remains open. Provide a documented import template and preview in the interim. Do not claim the provisional fields reproduce the unseen workbook.

## Workflow Improvements

Updated 2026-12-06: support supplier filters, per-material history links, Philippine-date history filtering, matching Excel exports, restock lists, explicit workspace refresh, stale-edit detection, unsaved-form protection, and variant drafts with zero opening stock. Settings can download a private SQLite backup, including account data. Keep these improvements within the existing single-administrator workflow and three routes.

## Brand Commitments

Preserve the established administrative shell and compact tabular workflow. Updated 2026-12-02: the user requested a new gradient color theme. Use blue-to-violet gradients for the sidebar and primary actions, soft cool gradient backgrounds, and white table/form surfaces. Updated 2026-12-03: improve reading comfort with self-hosted Manrope, larger type, a clear size hierarchy, and more consistent spacing. Continue using the impeccable quality floor. Updated 2026-12-05: the user confirmed the business name as Jessy Apparel. Use this name across the application and supporting materials.

## Evidence on Hand

GitHub Spec Kit source under .references/spec-kit. No original inventory workbook, logo, or real shop data received.

## Product Principles

- Quantities must remain accurate, with a transaction history for every stock change.
- Show units everywhere a quantity is actionable.
- Keep local setup simple and all demonstration data separate from real business claims.
- Let the supplied workbook determine the final data structure once available.
