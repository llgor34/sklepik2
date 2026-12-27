Flyway migrations. An applied migration is never edited.

New ones are named `V<yyyyMMddHHmm>__<module>_<what>.sql` (UTC time of writing), for example `V202701041530__catalog_products.sql`, so that people working in parallel never take the same number.
Tables start with the module's name (`catalog_product`) and have no foreign keys to another module's tables.
